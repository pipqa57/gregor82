import type {
  Bet,
  Round
} from "@prisma/client";

import {
  FAIR_VERSION,

  commitment,

  mineMultiplier,

  type BetStatus,

  type BetView,

  type ChatItem,

  type FairProof,

  type Game,

  type GameResult,

  type LiveBet,

  type MinesResult,

  type PlayerState
} from "@orbit/shared";

import {
  db,
  integer
} from "./db";

import {
  config
} from "./config";

export function publicBet(
  bet: Bet & {
    round: Round;
  }
): BetView {
  return {
    id: bet.id,

    roundId: bet.roundId,

    game: bet.round.game as Game,

    slot: bet.slot,

    stake: integer(bet.stake),

    payout: integer(bet.payout),

    multiplier: integer(bet.multiplier),

    status: bet.status as BetStatus,

    createdAt: bet.createdAt.getTime(),

    settledAt:
      bet.settledAt?.getTime() ?? null,

    result:
      bet.round.status === "FINISHED"
        ? JSON.parse(
            bet.round.result
          ) as GameResult
        : null
  };
}

export async function getPlayerState(
  userId: string
): Promise<PlayerState> {
  const user = await db.user.findUniqueOrThrow({
    where: {
      id: userId
    }
  });

  const active = await db.bet.findMany({
    where: {
      userId,

      status: "ACTIVE"
    },

    include: {
      round: true
    }
  });

  const history = await db.bet.findMany({
    where: {
      userId,

      status: {
        not: "ACTIVE"
      }
    },

    include: {
      round: true
    },

    orderBy: [
      {
        settledAt: "desc"
      },

      {
        id: "desc"
      }
    ],

    take: 30
  });

  const mine = active.find(
    item => item.round.game === "MINES"
  );

  const field = mine
    ? JSON.parse(
        mine.round.result
      ) as MinesResult
    : null;

  return {
    id: user.id,

    name: user.name,

    isBot: user.isBot,

    balance: integer(user.balance),

    revision: user.revision,

    seed: {
      version: FAIR_VERSION,

      commitment: commitment(
        user.serverSeed
      ),

      clientSeed: user.clientSeed,

      nonce: user.nonce
    },

    faucetAvailableAt: user.faucetAt
      ? user.faucetAt.getTime() +
        config.FAUCET_COOLDOWN_MS
      : 0,

    crashBets: active
      .filter(
        item => item.round.game === "CRASH"
      )
      .map(item => ({
        id: item.id,

        roundId: item.roundId,

        slot: item.slot as 0 | 1,

        stake: integer(item.stake),

        autoCashoutX100:
          item.autoCashoutX100
      })),

    mines: mine && field
      ? {
          roundId: mine.roundId,

          stake: integer(mine.stake),

          mines: field.mines,

          opened: field.opened,

          revision: field.opened.length,

          commitment:
            mine.round.commitment,

          multiplier: mineMultiplier(
            field.mines,
            field.opened.length
          ),

          nextMultiplier:
            field.opened.length <
            25 - field.mines
              ? mineMultiplier(
                  field.mines,
                  field.opened.length + 1
                )
              : null
        }
      : null,

    history: history.map(publicBet)
  };
}

export async function getFairProof(
  userId: string,
  roundId: string
): Promise<FairProof> {
  if (
    typeof roundId !== "string" ||
    roundId.length < 1 ||
    roundId.length > 100
  ) {
    throw new Error("INVALID_ROUND_ID");
  }

  const round = await db.round.findFirst({
    where: {
      id: roundId,

      status: "FINISHED",

      OR: [
        {
          game: "CRASH"
        },

        {
          bets: {
            some: {
              userId
            }
          }
        }
      ]
    }
  });

  if (
    !round ||
    !round.finishedAt
  ) {
    throw new Error("ROUND_NOT_AVAILABLE");
  }

  return {
    roundId: round.id,

    game: round.game as Game,

    version: round.version,

    serverSeed: round.serverSeed,

    clientSeed: round.clientSeed,

    nonce: round.nonce,

    commitment: round.commitment,

    input: JSON.parse(round.input),

    result: JSON.parse(
      round.result
    ) as GameResult,

    createdAt: round.createdAt.getTime(),

    finishedAt: round.finishedAt.getTime()
  };
}

export async function chatHistory(): Promise<
  ChatItem[]
> {
  const items = await db.chatMessage.findMany({
    orderBy: {
      createdAt: "desc"
    },

    take: 60,

    include: {
      user: {
        select: {
          name: true,

          isBot: true
        }
      }
    }
  });

  return items.reverse().map(item => ({
    id: item.id,

    userId: item.userId,

    name: item.user.name,

    isBot: item.user.isBot,

    text: item.text,

    time: item.createdAt.getTime()
  }));
}

export async function addChatMessage(
  userId: string,

  text: string
): Promise<ChatItem> {
  const message = await db.chatMessage.create({
    data: {
      userId,

      text
    },

    include: {
      user: {
        select: {
          name: true,

          isBot: true
        }
      }
    }
  });

  return {
    id: message.id,

    userId,

    name: message.user.name,

    isBot: message.user.isBot,

    text: message.text,

    time: message.createdAt.getTime()
  };
}

export async function liveHistory(): Promise<
  LiveBet[]
> {
  const items = await db.bet.findMany({
    where: {
      status: {
        in: ["WON", "LOST"]
      }
    },

    include: {
      user: {
        select: {
          name: true,

          isBot: true
        }
      },

      round: {
        select: {
          game: true
        }
      }
    },

    orderBy: {
      settledAt: "desc"
    },

    take: 40
  });

  return items.map(item => ({
    id: item.id,

    userId: item.userId,

    name: item.user.name,

    isBot: item.user.isBot,

    game: item.round.game as Game,

    stake: integer(item.stake),

    payout: integer(item.payout),

    multiplier: integer(item.multiplier),

    time:
      item.settledAt?.getTime() ??
      item.createdAt.getTime()
  }));
}
