import {
  CRASH_TICK_MS,

  FAIR_VERSION,

  commitment,

  crashPoint,

  crashMultiplier,

  crashPayout,

  crashDurationMs,

  autoCashoutReached,

  type CrashCommand,

  type CrashHistoryEntry,

  type CrashPhase,

  type CrashState,

  type CrashResult
} from "@orbit/shared";

import {
  db,
  integer
} from "./db";

import {
  config
} from "./config";

import {
  serialized
} from "./queue";

import {
  secret
} from "./sessions";

import {
  createBet,
  mutateOnce,
  settleBet
} from "./ledger";

interface CurrentRound {
  id: string;

  nonce: number;

  startsAt: number;

  commitment: string;

  clientSeed: string;

  point: number;
}

interface AutoBet {
  betId: string;

  userId: string;

  target: number;
}

interface CrashHooks {
  onTick: (
    state: CrashState
  ) => void;

  onBoom: (
    state: CrashState
  ) => void;

  onSettled: (
    betIds: string[]
  ) => Promise<void>;
}

export class CrashEngine {
  private current!: CurrentRound;

  private history: CrashHistoryEntry[] = [];

  private phase: CrashPhase = "WAITING";

  private multiplier = 100;

  private endedAt = 0;

  private busy = false;

  private timer:
    ReturnType<typeof setInterval> |
    undefined;

  private readonly auto =
    new Map<string, AutoBet>();

  constructor(
    private readonly hooks: CrashHooks
  ) {}

  snapshot(
    now = Date.now()
  ): CrashState {
    return {
      roundId: this.current.id,

      phase: this.phase,

      startsAt: this.current.startsAt,

      serverTime: now,

      elapsedMs:
        this.phase === "WAITING"
          ? 0
          : this.phase === "CRASHED"
            ? crashDurationMs(this.current.point)
            : Math.max(
                0,
                now - this.current.startsAt
              ),

      multiplierX100: this.multiplier,

      seed: {
        version: FAIR_VERSION,

        commitment: this.current.commitment,

        clientSeed: this.current.clientSeed,

        nonce: this.current.nonce
      },

      history: this.history.slice()
    };
  }

  private async createRound(
    nonce: number
  ) {
    const serverSeed = secret();

    const clientSeed =
      "ORBIT-GLOBAL-CRASH-V1";

    const startsAt =
      Date.now() +
      config.CRASH_WAIT_MS;

    const seed = {
      serverSeed,

      clientSeed,

      nonce
    };

    const round = await db.round.create({
      data: {
        game: "CRASH",

        status: "ACTIVE",

        version: FAIR_VERSION,

        ...seed,

        commitment: commitment(serverSeed),

        startsAt: new Date(startsAt)
      }
    });

    this.current = {
      id: round.id,

      nonce,

      startsAt,

      clientSeed,

      commitment: round.commitment,

      point: crashPoint(seed)
    };

    this.phase = "WAITING";

    this.multiplier = 100;

    this.auto.clear();
  }

  async start() {
    if (this.timer) return;

    const previous = await db.round.findMany({
      where: {
        game: "CRASH",

        status: "FINISHED"
      },

      orderBy: {
        createdAt: "desc"
      },

      take: 20
    });

    this.history = previous.map(round => {
      const result = JSON.parse(
        round.result
      ) as CrashResult;

      return {
        roundId: round.id,

        crashX100: result.crashX100
      };
    });

    const active = await db.round.findFirst({
      where: {
        game: "CRASH",

        status: "ACTIVE"
      },

      orderBy: {
        createdAt: "desc"
      },

      include: {
        bets: {
          where: {
            status: "ACTIVE"
          }
        }
      }
    });

    if (active && active.startsAt) {
      this.current = {
        id: active.id,

        nonce: active.nonce,

        startsAt:
          active.startsAt.getTime(),

        clientSeed: active.clientSeed,

        commitment: active.commitment,

        point: crashPoint({
          serverSeed: active.serverSeed,

          clientSeed: active.clientSeed,

          nonce: active.nonce
        })
      };

      this.phase = "WAITING";

      for (const bet of active.bets) {
        if (bet.autoCashoutX100 > 0) {
          this.auto.set(bet.id, {
            betId: bet.id,

            userId: bet.userId,

            target: bet.autoCashoutX100
          });
        }
      }

      await this.tick();
    } else {
      const last =
        await db.round.aggregate({
          where: {
            game: "CRASH"
          },

          _max: {
            nonce: true
          }
        });

      await this.createRound(
        (last._max.nonce ?? 0) + 1
      );
    }

    this.timer = setInterval(() => {
      if (this.busy) return;

      this.busy = true;

      void serialized(
        () => this.tick()
      )
        .catch(error => {
          console.error(
            "Crash tick failed:",
            error
          );
        })
        .finally(() => {
          this.busy = false;
        });
    }, CRASH_TICK_MS);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);

      this.timer = undefined;
    }
  }

  async execute(
    userId: string,
    command: CrashCommand
  ) {
    await this.advance();

    const response = await mutateOnce(
      userId,
      command,

      async tx => {
        if (
          command.roundId !== this.current.id
        ) {
          throw new Error("ROUND_CHANGED");
        }

        if (command.type === "CRASH_BET") {
          if (
            this.phase !== "WAITING" ||
            Date.now() >= this.current.startsAt
          ) {
            throw new Error("BETTING_CLOSED");
          }

          const existing = await tx.bet.findUnique({
            where: {
              userId_roundId_slot: {
                userId,

                roundId: this.current.id,

                slot: command.slot
              }
            }
          });

          if (existing) {
            throw new Error("SLOT_ALREADY_USED");
          }

          const bet = await createBet(
            tx,

            {
              userId,

              roundId: this.current.id,

              slot: command.slot,

              stake: command.amount,

              autoCashoutX100:
                command.autoCashoutX100
            }
          );

          return {
            roundId: this.current.id,

            betId: bet.id
          };
        }

        if (this.phase !== "FLYING") {
          throw new Error("CASHOUT_UNAVAILABLE");
        }

        const bet = await tx.bet.findUnique({
          where: {
            userId_roundId_slot: {
              userId,

              roundId: this.current.id,

              slot: command.slot
            }
          }
        });

        if (
          !bet ||
          bet.status !== "ACTIVE"
        ) {
          throw new Error("NO_ACTIVE_BET");
        }

        const currentX100 = crashMultiplier(
          Date.now() - this.current.startsAt
        );

        const autoReached =
          autoCashoutReached(
            bet.autoCashoutX100,
            currentX100,
            this.current.point
          );

        if (
          currentX100 >= this.current.point &&
          !autoReached
        ) {
          throw new Error("CRASH_ALREADY_OCCURRED");
        }

        const target = autoReached
          ? bet.autoCashoutX100
          : currentX100;

        const payout = crashPayout(
          integer(bet.stake),
          target
        );

        await settleBet(
          tx,

          bet,

          payout,

          target * 100
        );

        return {
          roundId: this.current.id,

          betId: bet.id
        };
      }
    );

    if (
      !response.replayed &&
      response.betId
    ) {
      if (
        command.type === "CRASH_BET" &&
        command.autoCashoutX100 > 0
      ) {
        this.auto.set(
          response.betId,

          {
            betId: response.betId,

            userId,

            target:
              command.autoCashoutX100
          }
        );
      }

      if (command.type === "CRASH_CASHOUT") {
        this.auto.delete(response.betId);
      }
    }

    return response;
  }

  private async advance() {
    const now = Date.now();

    if (this.phase === "CRASHED") {
      if (
        now - this.endedAt >=
        config.CRASH_END_MS
      ) {
        await this.createRound(
          this.current.nonce + 1
        );
      }

      return;
    }

    if (now < this.current.startsAt) {
      this.phase = "WAITING";

      this.multiplier = 100;

      return;
    }

    this.phase = "FLYING";

    const current = crashMultiplier(
      now - this.current.startsAt
    );

    const boom =
      current >= this.current.point;

    const due = [...this.auto.values()]
      .filter(item =>
        autoCashoutReached(
          item.target,

          current,

          this.current.point
        )
      );

    let settled: string[] = [];

    if (due.length || boom) {
      settled = await db.$transaction(
        async tx => {
          const completed: string[] = [];

          for (const item of due) {
            const bet = await tx.bet.findFirst({
              where: {
                id: item.betId,

                roundId: this.current.id,

                status: "ACTIVE"
              }
            });

            if (!bet) continue;

            const payout = crashPayout(
              integer(bet.stake),
              item.target
            );

            await settleBet(
              tx,

              bet,

              payout,

              item.target * 100
            );

            completed.push(bet.id);
          }

          if (boom) {
            const remaining =
              await tx.bet.findMany({
                where: {
                  roundId: this.current.id,

                  status: "ACTIVE"
                }
              });

            for (const bet of remaining) {
              await settleBet(
                tx,
                bet,
                0,
                0
              );

              completed.push(bet.id);
            }

            const result: CrashResult = {
              game: "CRASH",

              crashX100: this.current.point
            };

            await tx.round.update({
              where: {
                id: this.current.id
              },

              data: {
                status: "FINISHED",

                result: JSON.stringify(result),

                finishedAt: new Date(now)
              }
            });
          }

          return completed;
        },

        {
          maxWait: 5000,

          timeout: 30000
        }
      );

      for (const item of due) {
        this.auto.delete(item.betId);
      }
    }

    this.multiplier = Math.min(
      current,
      this.current.point
    );

    if (boom) {
      this.phase = "CRASHED";

      this.endedAt = now;

      this.history = [
        {
          roundId: this.current.id,

          crashX100: this.current.point
        },

        ...this.history
      ].slice(0, 20);

      this.auto.clear();

      this.hooks.onBoom(
        this.snapshot(now)
      );
    }

    if (settled.length > 0) {
      await this.hooks.onSettled(
        settled
      );
    }
  }

  private async tick() {
    await this.advance();

    this.hooks.onTick(
      this.snapshot()
    );
  }
}
