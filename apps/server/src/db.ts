import "./config";

import {
  PrismaClient,
  type Prisma
} from "@prisma/client";

export const db = new PrismaClient({
  log: ["error"]
});

export type Tx =
  Prisma.TransactionClient;

export async function initializeDatabase() {
  await db.$connect();

  await db.$queryRawUnsafe(
    "PRAGMA journal_mode = WAL"
  );

  await db.$queryRawUnsafe(
    "PRAGMA busy_timeout = 5000"
  );

  await db.$executeRawUnsafe(
    "PRAGMA foreign_keys = ON"
  );
}

export function integer(
  value: bigint
): number {
  const number = Number(value);

  if (!Number.isSafeInteger(number)) {
    throw new Error("INTEGER_OVERFLOW");
  }

  return number;
}
