import type { Action, CrashState } from "../shared/contracts";

import {
  db,
  createBet,
  settle,
  money,
  secret,
  serial
} from "./database";

import {
  hash,
  crashPoint,
  payout
} from "../shared/fair";

type CrashAction = Extract<
  Action,
  { type: "crash" } | { type: "cashout" }
>;

export class CrashEngine {
  private phase: CrashState["phase"] = "WAITING";

  private roundId = "";
  private commitment = "";
  private nonce = 0;
  private point = 100;
  private startsAt = 0;
  private endedAt = 0;
  private multi = 100;
  private pending = false;

  private history: CrashState["history"] = [];

  private readonly auto = new Map<string, number>();

  constructor(
    private broadcast: (
      state: CrashState,
      boom: boolean
    ) => void,

    private changed: (
      users: string[]
    ) => Promise<void>
  ) {}

  snapshot(): CrashState {
    return {
      roundId: this.roundId,
      phase: this.phase,
      multiplier: this.multi,
      startsAt: this.startsAt,
      commitment: this.commitment,
      clientSeed: "NEON-ORBIT-PUBLIC",
      nonce: this.nonce,
      serverTime: Date.now(),
      history: this.history.slice()
    };
  }

  private current(now: number): number {
    const seconds = Math.max(
      0,
      (now - this.startsAt) / 1000
    );

    return Math.min(
      100_000,
      Math.floor(100 * Math.exp(0.085 * seconds))
    );
  }

  private async newRound() {
    const serverSeed = secret();
    const clientSeed = "NEON-ORBIT-PUBLIC";

    const nonce = this.nonce + 1;

    const round = await db.gameRound.create({
      data: {
        game: "CRASH",
        status: "ACTIVE",
        serverSeed,
        clientSeed,
        nonce,
        commitment: hash(serverSeed)
      }
    });

    this.nonce = nonce;
    this.roundId = round.id;
    this.commitment = round.commitment;
    this.point = crashPoint({
      serverSeed,
      clientSeed,
      nonce
    });

    this.phase = "WAITING";
    this.multi = 100;
    this.startsAt = Date.now() + 5000;
    this.auto.clear();
  }

  async start() {
    await db.$transaction(async tx => {
      const interrupted = await tx.bet.findMany({
        where: {
          status: "ACTIVE",
          round: { game: "CRASH" }
        }
      });

      for (const bet of interrupted) {
        await settle(
          tx,
          bet,
          money(bet.amount),
          100,
          "REFUNDED"
        );
      }

      await tx.gameRound.updateMany({
        where: {
          game: "CRASH",
          status: "ACTIVE"
        },
        data: {
          status: "CANCELLED",
          finishedAt: new Date()
        }
      });
    });

    const previous = await db.gameRound.findMany({
      where: {
        game: "CRASH",
        status: "FINISHED"
      },
      orderBy: { createdAt: "desc" },
      take: 15
    });

    this.history = previous.map(round => ({
      id: round.id,
      multiplier: round.outcome ?? 100
    }));

    const last = await db.gameRound.aggregate({
      where: { game: "CRASH" },
      _max: { nonce: true }
    });

    this.nonce = last._max.nonce ?? 0;

    await this.newRound();

    setInterval(() => {
      if (this.pending) return;

      this.pending = true;

      void serial(() => this.tick())
        .catch(console.error)
        .finally(() => {
          this.pending = false;
        });
    }, 50);
  }

  async handle(
    userId: string,
    action: CrashAction
  ) {
    await this.tick();

    if (action.roundId !== this.roundId) {
      throw new Error("Раунд уже сменился");
    }

    if (action.type === "crash") {
      if (
        this.phase !== "WAITING" ||
        Date.now() >= this.startsAt
      ) {
        throw new Error("Приём ставок закрыт");
      }

      await db.$transaction(async tx => {
        const existing = await tx.bet.findUnique({
          where: {
            userId_roundId: {
              userId,
              roundId: this.roundId
            }
          }
        });

        if (existing) {
          throw new Error("Ставка уже принята");
        }

        await createBet(
          tx,
          userId,
          this.roundId,
          action.amount,
          {},
          action.autoCashout
        );
      });

      if (action.autoCashout > 0) {
        this.auto.set(userId, action.autoCashout);
      }

      return;
    }

    const current = this.current(Date.now());

    if (
      this.phase !== "FLYING" ||
      current >= this.point
    ) {
      throw new Error("Кэшаут уже недоступен");
    }

    await db.$transaction(async tx => {
      const bet = await tx.bet.findFirst({
        where: {
          userId,
          roundId: this.roundId,
          status: "ACTIVE"
        }
      });

      if (!bet) {
        throw new Error("Нет активной ставки");
      }

      const effective =
        bet.autoCashout > 0 && bet.autoCashout <= current
          ? bet.autoCashout
          : current;

      await settle(
        tx,
        bet,
        payout(money(bet.amount), effective),
        effective
      );
    });

    this.auto.delete(userId);
  }

  private async tick() {
    const now = Date.now();

    if (this.phase === "CRASHED") {
      if (now - this.endedAt >= 3000) {
        await this.newRound();
      }

      this.broadcast(this.snapshot(), false);
      return;
    }

    if (this.phase === "WAITING") {
      if (now < this.startsAt) {
        this.broadcast(this.snapshot(), false);
        return;
      }

      this.phase = "FLYING";
    }

    const current = this.current(now);
    const boom = current >= this.point;

    const due = [...this.auto].filter(
      ([, target]) =>
        target <= current && target < this.point
    );

    const changed = new Set<string>();

    if (due.length || boom) {
      await db.$transaction(async tx => {
        for (const [userId, target] of due) {
          const bet = await tx.bet.findFirst({
            where: {
              userId,
              roundId: this.roundId,
              status: "ACTIVE"
            }
          });

          if (bet) {
            await settle(
              tx,
              bet,
              payout(money(bet.amount), target),
              target
            );

            changed.add(userId);
          }
        }

        if (boom) {
          const active = await tx.bet.findMany({
            where: {
              roundId: this.roundId,
              status: "ACTIVE"
            }
          });

          for (const bet of active) {
            await settle(tx, bet, 0, 0);
            changed.add(bet.userId);
          }

          await tx.gameRound.update({
            where: { id: this.roundId },
            data: {
              status: "FINISHED",
              outcome: this.point,
              finishedAt: new Date()
            }
          });
        }
      });

      for (const [userId] of due) {
        this.auto.delete(userId);
      }
    }

    this.multi = Math.min(current, this.point);

    if (boom) {
      this.phase = "CRASHED";
      this.endedAt = now;

      this.history = [
        {
          id: this.roundId,
          multiplier: this.point
        },
        ...this.history
      ].slice(0, 15);

      this.auto.clear();
    }

    this.broadcast(this.snapshot(), boom);

    if (changed.size) {
      await this.changed([...changed]);
    }
  }
}
