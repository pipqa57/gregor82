import {
  PrismaClient,
  Prisma,
  type Bet,
  type GameRound
} from "@prisma/client";

import { randomBytes } from "node:crypto";

import {
  type BetView,
  type Game,
  type Player,
  INITIAL_BALANCE,
  MIN_BET,
  MAX_BET
} from "../shared/contracts";

import {
  hash,
  mineMultiplier
} from "../shared/fair";

export const db = new PrismaClient();

export type Tx = Prisma.TransactionClient;

let queue: Promise<unknown> = Promise.resolve();

export function serial<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task, task);

  queue = result.then(
    () => undefined,
    () => undefined
  );

  return result;
}

export function secret(): string {
  return randomBytes(32).toString("hex");
}

export function money(value: bigint): number {
  const n = Number(value);

  if (!Number.isSafeInteger(n)) {
    throw new Error("Баланс превышает точность клиента");
  }

  return n;
}

export async function getUser(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    throw new Error("Некорректный токен");
  }

  const tokenHash = hash(token);

  return db.user.upsert({
    where: { tokenHash },
    update: {},
    create: {
      tokenHash,
      name: `Pilot-${tokenHash.slice(0, 6)}`,
      serverSeed: secret(),
      clientSeed: secret().slice(0, 16),
      balance: BigInt(INITIAL_BALANCE),
      transactions: {
        create: {
          kind: "INITIAL",
          delta: BigInt(INITIAL_BALANCE),
          balance: BigInt(INITIAL_BALANCE)
        }
      }
    }
  });
}

export async function changeBalance(
  tx: Tx,
  userId: string,
  delta: number,
  kind: string,
  betId?: string
) {
  if (!Number.isSafeInteger(delta) || delta === 0) {
    throw new Error("Недопустимая сумма операции");
  }

  const updated = await tx.user.updateMany({
    where: {
      id: userId,
      ...(delta < 0
        ? { balance: { gte: BigInt(-delta) } }
        : {
            balance: {
              lte: BigInt(Number.MAX_SAFE_INTEGER - delta)
            }
          })
    },
    data: {
      balance: { increment: BigInt(delta) }
    }
  });

  if (updated.count !== 1) {
    throw new Error(
      delta < 0
        ? "Недостаточно демо-кредитов"
        : "Достигнут лимит баланса"
    );
  }

  const user = await tx.user.findUniqueOrThrow({
    where: { id: userId }
  });

  await tx.transaction.create({
    data: {
      userId,
      betId,
      kind,
      delta: BigInt(delta),
      balance: user.balance
    }
  });

  return user.balance;
}

export async function createBet(
  tx: Tx,
  userId: string,
  roundId: string,
  amount: number,
  details: object = {},
  autoCashout = 0
) {
  if (
    !Number.isSafeInteger(amount) ||
    amount < MIN_BET ||
    amount > MAX_BET
  ) {
    throw new Error("Недопустимый размер ставки");
  }

  const bet = await tx.bet.create({
    data: {
      userId,
      roundId,
      amount: BigInt(amount),
      autoCashout,
      details: JSON.stringify(details)
    }
  });

  await changeBalance(
    tx,
    userId,
    -amount,
    "STAKE",
    bet.id
  );

  return bet;
}

export async function settle(
  tx: Tx,
  bet: Bet,
  value: number,
  multi: number,
  status = value > 0 ? "WON" : "LOST"
) {
  const updated = await tx.bet.updateMany({
    where: {
      id: bet.id,
      status: "ACTIVE"
    },
    data: {
      payout: BigInt(value),
      multiplier: multi,
      settledAt: new Date(),
      status
    }
  });

  if (updated.count !== 1) {
    throw new Error("Ставка уже рассчитана");
  }

  if (value > 0) {
    await changeBalance(
      tx,
      bet.userId,
      value,
      status === "REFUNDED" ? "REFUND" : "PAYOUT",
      bet.id
    );
  }
}

export function view(
  bet: Bet & { round: GameRound }
): BetView {
  const finishedMine =
    bet.round.game === "MINES" &&
    bet.round.status === "FINISHED";

  const mineData: MineData | null = finishedMine
    ? JSON.parse(bet.round.data)
    : null;

  return {
    id: bet.id,
    roundId: bet.roundId,
    game: bet.round.game as Game,
    amount: money(bet.amount),
    payout: money(bet.payout),
    multiplier: bet.multiplier,
    status: bet.status,
    outcome:
      bet.round.status === "FINISHED"
        ? bet.round.outcome
        : null,

    ...(mineData
      ? {
          mineResult: {
            positions: mineData.positions,
            opened: mineData.opened,
            explodedCell: mineData.explodedCell ?? null
          }
        }
      : {})
  };
}

export interface MineData {
  mines: number;
  positions: number[];
  opened: number[];
  explodedCell?: number | null;
}

export async function playerState(
  userId: string
): Promise<Player> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId }
  });

  const active = await db.bet.findMany({
    where: { userId, status: "ACTIVE" },
    include: { round: true }
  });

  const history = await db.bet.findMany({
    where: {
      userId,
      status: { not: "ACTIVE" }
    },
    include: { round: true },
    orderBy: { createdAt: "desc" },
    take: 30
  });

  const crash = active.find(
    b => b.round.game === "CRASH"
  );

  const mine = active.find(
    b => b.round.game === "MINES"
  );

  const data: MineData | null = mine
    ? JSON.parse(mine.round.data)
    : null;

  return {
    id: user.id,
    name: user.name,
    balance: money(user.balance),
    nonce: user.nonce,
    commitment: hash(user.serverSeed),
    clientSeed: user.clientSeed,
    faucetAt: user.faucetAt?.getTime() ?? 0,
    crashBet: crash ? view(crash) : null,

    mine: mine && data
      ? {
          roundId: mine.roundId,
          mines: data.mines,
          amount: money(mine.amount),
          opened: data.opened,
          multiplier: mineMultiplier(
            data.mines,
            data.opened.length
          )
        }
      : null,

    history: history.map(view)
  };
}
