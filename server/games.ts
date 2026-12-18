import { z } from "zod";

import {
  db,
  secret,
  settle,
  changeBalance,
  createBet,
  money,
  type MineData
} from "./database";

import {
  settleRoulette,
  validatePositions
} from "../shared/roulette";

import {
  hash,
  rouletteNumber,
  diceNumber,
  minePositions,
  mineMultiplier,
  payout
} from "../shared/fair";

import {
  MIN_BET,
  MAX_BET,
  FAUCET_AMOUNT,
  FAUCET_COOLDOWN,
  type Action,
  type FairProof,
  type Game
} from "../shared/contracts";

const amount = z.number().int().min(MIN_BET).max(MAX_BET);
const nonce = z.number().int().nonnegative();
const roundId = z.string().min(1).max(80);

const choice = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("straight"),
    value: z.number().int().min(0).max(36)
  }),
  z.object({
    kind: z.literal("dozen"),
    value: z.number().int().min(1).max(3)
  }),
  z.object({
    kind: z.literal("column"),
    value: z.number().int().min(1).max(3)
  }),
  z.object({ kind: z.literal("red") }),
  z.object({ kind: z.literal("black") }),
  z.object({ kind: z.literal("even") }),
  z.object({ kind: z.literal("odd") })
]);

export const actionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("crash"),
    amount,
    roundId,
    autoCashout: z.number().int().refine(
      value => value === 0 ||
        (value >= 101 && value <= 100_000)
    )
  }),

  z.object({
    type: z.literal("cashout"),
    roundId
  }),

  z.object({
    type: z.literal("roulette"),

    nonce,

    positions: z.array(
      z.object({
        choice,
        amount
      }).strict()
    ).min(1).max(47)
  }).strict(),

  z.object({
    type: z.literal("dice"),
    amount,
    nonce,
    face: z.number().int().min(1).max(6)
  }),

  z.object({
    type: z.literal("mines"),
    amount,
    nonce,
    mines: z.number().int().min(1).max(24)
  }),

  z.object({
    type: z.literal("reveal"),
    roundId,
    cell: z.number().int().min(0).max(24),
    revision: z.number().int().min(0).max(24)
  }),

  z.object({
    type: z.literal("collect"),
    roundId
  }),

  z.object({
    type: z.literal("faucet")
  }),

  z.object({
    type: z.literal("seed"),
    seed: z.string().trim().min(1).max(64)
  })
]);

type PersonalAction = Exclude<
  Action,
  { type: "crash" } | { type: "cashout" }
>;

export async function personalGame(
  userId: string,
  action: PersonalAction
): Promise<void> {
  await db.$transaction(async tx => {
    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId }
    });

    if (action.type === "seed") {
      await tx.user.update({
        where: { id: userId },
        data: { clientSeed: action.seed }
      });

      return;
    }

    if (action.type === "faucet") {
      const now = Date.now();
      const last = user.faucetAt?.getTime() ?? 0;

      if (now - last < FAUCET_COOLDOWN) {
        throw new Error("Кран восстанавливается 60 секунд");
      }

      await tx.user.update({
        where: { id: userId },
        data: { faucetAt: new Date(now) }
      });

      await changeBalance(
        tx,
        userId,
        FAUCET_AMOUNT,
        "FAUCET"
      );

      return;
    }

    if (action.type === "reveal" || action.type === "collect") {
      const bet = await tx.bet.findFirst({
        where: {
          userId,
          roundId: action.roundId,
          status: "ACTIVE",
          round: {
            game: "MINES",
            status: "ACTIVE"
          }
        },
        include: { round: true }
      });

      if (!bet) {
        throw new Error("Партия завершена или не найдена");
      }

      const data: MineData = JSON.parse(bet.round.data);

      let finished = action.type === "collect";
      let exploded = false;

      if (action.type === "collect" && !data.opened.length) {
        throw new Error("Сначала откройте безопасную клетку");
      }

      if (action.type === "reveal") {
        if (data.opened.length !== action.revision) {
          throw new Error("Состояние поля изменилось");
        }

        if (data.opened.includes(action.cell)) {
          throw new Error("Клетка уже открыта");
        }

        exploded = data.positions.includes(action.cell);

        if (exploded) {
          data.explodedCell = action.cell;
        }

        if (!exploded) {
          data.opened.push(action.cell);
        }

        finished =
          exploded ||
          data.opened.length === 25 - data.mines;
      }

      const multi = exploded
        ? 0
        : mineMultiplier(data.mines, data.opened.length);

      await tx.gameRound.update({
        where: { id: bet.roundId },
        data: {
          data: JSON.stringify(data),
          status: finished ? "FINISHED" : "ACTIVE",
          outcome: finished
            ? exploded ? -1 : data.opened.length
            : null,
          finishedAt: finished ? new Date() : null
        }
      });

      if (finished) {
        await settle(
          tx,
          bet,
          payout(money(bet.amount), multi),
          multi
        );
      }

      return;
    }

    if (user.nonce !== action.nonce) {
      throw new Error("Ставка устарела или уже обработана");
    }

    if (action.type === "mines") {
      const existing = await tx.bet.findFirst({
        where: {
          userId,
          status: "ACTIVE",
          round: { game: "MINES" }
        }
      });

      if (existing) {
        throw new Error("Сначала завершите текущую партию");
      }
    }

    const seed = {
      serverSeed: user.serverSeed,
      clientSeed: user.clientSeed,
      nonce: user.nonce
    };

    const game: Game =
      action.type === "roulette"
        ? "ROULETTE"
        : action.type === "dice"
          ? "DICE"
          : "MINES";

    let outcome: number | null = null;
    let multi = 0;

    let data: object = {};

    const amount =
      action.type === "roulette"
        ? validatePositions(action.positions)
        : action.amount;

    let calculatedPayout = 0;

    if (action.type === "roulette") {
      outcome = rouletteNumber(seed);

      const calculation = settleRoulette(
        action.positions,
        outcome
      );

      multi = calculation.effectiveMultiplier;

      calculatedPayout = calculation.totalPayout;

      data = {
        settlement: calculation
      };
    }

    if (action.type === "dice") {
      outcome = diceNumber(seed);

      multi = outcome === action.face ? 594 : 0;

      calculatedPayout = payout(
        amount,
        multi
      );
    }

    if (action.type === "mines") {
      data = {
        mines: action.mines,
        positions: minePositions(seed, action.mines),
        opened: [],
        explodedCell: null
      };
    }

    const instant = action.type !== "mines";

    const round = await tx.gameRound.create({
      data: {
        game,
        ...seed,

        commitment: hash(seed.serverSeed),

        status: instant
          ? "FINISHED"
          : "ACTIVE",

        outcome,

        data: JSON.stringify(data),

        finishedAt: instant
          ? new Date()
          : null
      }
    });

    const bet = await createBet(
      tx,
      userId,
      round.id,
      amount,
      action
    );

    if (instant) {
      await settle(
        tx,
        bet,
        calculatedPayout,
        multi
      );
    }

    const rotated = await tx.user.updateMany({
      where: {
        id: userId,
        nonce: action.nonce
      },
      data: {
        nonce: { increment: 1 },
        serverSeed: secret()
      }
    });

    if (rotated.count !== 1) {
      throw new Error("Обнаружена повторная операция");
    }
  });
}

export async function getProof(
  userId: string,
  id: string
): Promise<FairProof> {
  if (typeof id !== "string" || id.length > 80) {
    throw new Error("Некорректный ID");
  }

  const round = await db.gameRound.findFirst({
    where: {
      id,
      status: "FINISHED",
      OR: [
        { game: "CRASH" },
        { bets: { some: { userId } } }
      ]
    }
  });

  if (!round || round.outcome === null) {
    throw new Error("Раунд не завершён или недоступен");
  }

  const proof: FairProof = {
    id: round.id,
    game: round.game as Game,
    commitment: round.commitment,
    serverSeed: round.serverSeed,
    clientSeed: round.clientSeed,
    nonce: round.nonce,
    outcome: round.outcome
  };

  if (round.game === "MINES") {
    const data: MineData = JSON.parse(round.data);

    proof.mines = data.positions;
    proof.mineCount = data.mines;
  }

  return proof;
}
