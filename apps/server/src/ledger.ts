import type {
  Bet
} from "@prisma/client";

import {
  MAX_STAKE,
  MIN_STAKE,
  MAX_PLINKO_BATCH,
  type Command,
  type CommandReceipt,
  hashText
} from "@orbit/shared";

import {
  db,
  integer,
  type Tx
} from "./db";

export interface MutationResult {
  roundId: string | null;
  betId: string | null;
}

export async function changeBalance(
  tx: Tx,
  userId: string,
  delta: number,
  kind: string,
  betId?: string
): Promise<number> {
  if (
    !Number.isSafeInteger(delta) ||
    delta === 0
  ) {
    throw new Error("INVALID_BALANCE_CHANGE");
  }

  const update = await tx.user.updateMany({
    where: {
      id: userId,

      ...(delta < 0
        ? {
            balance: {
              gte: BigInt(-delta)
            }
          }
        : {
            balance: {
              lte: BigInt(
                Number.MAX_SAFE_INTEGER - delta
              )
            }
          })
    },

    data: {
      balance: {
        increment: BigInt(delta)
      },

      revision: {
        increment: 1
      }
    }
  });

  if (update.count !== 1) {
    throw new Error(
      delta < 0
        ? "INSUFFICIENT_BALANCE"
        : "BALANCE_LIMIT"
    );
  }

  const user = await tx.user.findUniqueOrThrow({
    where: {
      id: userId
    },

    select: {
      balance: true
    }
  });

  await tx.ledgerTransaction.create({
    data: {
      userId,

      betId,

      kind,

      delta: BigInt(delta),

      balance: user.balance
    }
  });

  return integer(user.balance);
}

export async function createBet(
  tx: Tx,

  options: {
    userId: string;
    roundId: string;
    stake: number;
    slot?: number;
    autoCashoutX100?: number;
    batch?: boolean;
  }
) {
  const maximum = options.batch
    ? MAX_STAKE * MAX_PLINKO_BATCH
    : MAX_STAKE;

  if (
    !Number.isSafeInteger(options.stake) ||
    options.stake < MIN_STAKE ||
    options.stake > maximum
  ) {
    throw new Error("INVALID_STAKE");
  }

  const bet = await tx.bet.create({
    data: {
      userId: options.userId,

      roundId: options.roundId,

      slot: options.slot ?? 0,

      stake: BigInt(options.stake),

      autoCashoutX100:
        options.autoCashoutX100 ?? 0
    }
  });

  await changeBalance(
    tx,
    options.userId,
    -options.stake,
    "STAKE",
    bet.id
  );

  return bet;
}

export async function settleBet(
  tx: Tx,

  bet: Bet,

  payout: number,

  multiplier: number,

  status:
    | "WON"
    | "LOST"
    | "REFUNDED" =
      payout > 0 ? "WON" : "LOST"
) {
  if (
    !Number.isSafeInteger(payout) ||
    payout < 0 ||
    !Number.isSafeInteger(multiplier) ||
    multiplier < 0
  ) {
    throw new Error("INVALID_SETTLEMENT");
  }

  const settled = await tx.bet.updateMany({
    where: {
      id: bet.id,

      status: "ACTIVE"
    },

    data: {
      payout: BigInt(payout),

      multiplier: BigInt(multiplier),

      settledAt: new Date(),

      status
    }
  });

  if (settled.count !== 1) {
    throw new Error("BET_ALREADY_SETTLED");
  }

  if (payout > 0) {
    await changeBalance(
      tx,
      bet.userId,
      payout,

      status === "REFUNDED"
        ? "REFUND"
        : "PAYOUT",

      bet.id
    );
  } else {
    await tx.user.update({
      where: {
        id: bet.userId
      },

      data: {
        revision: {
          increment: 1
        }
      }
    });
  }
}

export async function mutateOnce(
  userId: string,

  command: Command,

  operation: (
    tx: Tx
  ) => Promise<MutationResult>
): Promise<CommandReceipt> {
  const fingerprint = hashText(
    JSON.stringify(command)
  );

  return db.$transaction(
    async tx => {
      const previous =
        await tx.receipt.findUnique({
          where: {
            userId_requestId: {
              userId,

              requestId: command.requestId
            }
          }
        });

      if (previous) {
        if (
          previous.fingerprint !== fingerprint
        ) {
          throw new Error("REQUEST_ID_CONFLICT");
        }

        const result = JSON.parse(
          previous.response
        ) as MutationResult;

        return {
          ...result,

          requestId: command.requestId,

          replayed: true
        };
      }

      const result = await operation(tx);

      await tx.receipt.create({
        data: {
          userId,

          requestId: command.requestId,

          fingerprint,

          response: JSON.stringify(result)
        }
      });

      return {
        ...result,

        requestId: command.requestId,

        replayed: false
      };
    },

    {
      maxWait: 5000,

      timeout: 15000
    }
  );
}
