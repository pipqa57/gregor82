import type {
  FastifyInstance,
  FastifyRequest,
} from "fastify";

import type {
  Bet,
  Prisma,
  PrismaClient,
} from "@prisma/client";

import { z } from "zod";

import {
  AVATARS,
  GAMES,

  type AvatarId,
  type BetView,
  type Game,
  type LeaderboardRow,
  type PlatformProfile,
} from "@orbit/shared";

interface PlatformDependencies {
  prisma: PrismaClient;

  authenticate: (
    request: FastifyRequest,
  ) => Promise<string | null>;

  toBetView: (
    bet: Bet,
  ) => BetView | Promise<BetView>;

  onlineCount: () => number;

  botCount: () => number;

  identityChanged?: (
    userId: string,
  ) => Promise<void>;
}

const identitySchema = z.object({
  name: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(
      /^[\p{L}\p{N}_ -]+$/u,
      "Недопустимые символы в имени",
    ),

  avatar: z.enum(AVATARS),
}).strict();

const pageSchema = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .default(15),

  offset: z.coerce
    .number()
    .int()
    .min(0)
    .max(100000)
    .default(0),

  game: z.enum(GAMES).optional(),
});

function asAvatar(value: string): AvatarId {
  return AVATARS.includes(value as AvatarId)
    ? value as AvatarId
    : "ORBIT";
}

function asGame(value: string): Game | null {
  return GAMES.includes(value as Game)
    ? value as Game
    : null;
}

function safeNumber(value: bigint | number | null) {
  const result = Number(value ?? 0);

  if (!Number.isSafeInteger(result)) {
    throw new Error(
      "Значение выходит за пределы безопасного диапазона",
    );
  }

  return result;
}

function epoch(value: Date | bigint | number) {
  return value instanceof Date
    ? value.getTime()
    : Number(value);
}

const completedStatuses = [
  "WON",
  "LOST",
] as const;

interface WinnerCountRow {
  wins: bigint;
}

interface LeaderboardDatabaseRow {
  id: string;
  name: string;
  avatar: string;

  wagered: bigint;

  profit: bigint;

  bets: bigint;

  multiplier: bigint;
}

export async function registerPlatformRoutes(
  app: FastifyInstance,
  dependencies: PlatformDependencies,
) {
  const {
    prisma,
    authenticate,
    toBetView,
  } = dependencies;

  app.get(
    "/api/platform/profile",
    async (request, reply) => {
      const userId = await authenticate(request);

      if (!userId) {
        return reply.code(401).send({
          message: "Сессия недоступна",
        });
      }

      const where: Prisma.BetWhereInput = {
        userId,

        status: {
          in: [...completedStatuses],
        },
      };

      const [
        user,
        totals,
        favorites,
        winners,
      ] = await prisma.$transaction([
        prisma.user.findUniqueOrThrow({
          where: {
            id: userId,
          },

          select: {
            id: true,
            name: true,
            avatar: true,
            revision: true,
          },
        }),

        prisma.bet.aggregate({
          where,

          _sum: {
            stake: true,
            payout: true,
          },

          _max: {
            multiplier: true,
          },

          _count: {
            _all: true,
          },
        }),

        prisma.bet.groupBy({
          by: ["game"],

          where,

          _count: {
            game: true,
          },

          orderBy: [
            {
              _count: {
                game: "desc",
              },
            },
            {
              game: "asc",
            },
          ],

          take: 1,
        }),

        prisma.$queryRaw<WinnerCountRow[]>`
          SELECT COUNT(*) AS wins
          FROM "Bet"
          WHERE "userId" = ${userId}
            AND "status" IN ('WON', 'LOST')
            AND "payout" > "stake"
        `,
      ]);

      const wagered = safeNumber(
        totals._sum.stake,
      );

      const paid = safeNumber(
        totals._sum.payout,
      );

      const count = totals._count._all;

      const winningBets = safeNumber(
        winners[0]?.wins ?? 0n,
      );

      const result: PlatformProfile = {
        identity: {
          id: user.id,

          name: user.name,

          avatar: asAvatar(user.avatar),
        },

        revision: safeNumber(user.revision),

        statistics: {
          totalWagered: wagered,

          totalPayout: paid,

          netProfit: paid - wagered,

          settledBets: count,

          winningBets,

          winRate:
            count > 0
              ? winningBets / count
              : 0,

          biggestMultiplier: safeNumber(
            totals._max.multiplier,
          ),

          favoriteGame: favorites[0]
            ? asGame(favorites[0].game)
            : null,
        },
      };

      reply.header(
        "Cache-Control",
        "private, no-store",
      );

      return result;
    },
  );

  app.patch(
    "/api/platform/profile",
    async (request, reply) => {
      const userId = await authenticate(request);

      if (!userId) {
        return reply.code(401).send({
          message: "Сессия недоступна",
        });
      }

      const parsed = identitySchema.safeParse(
        request.body,
      );

      if (!parsed.success) {
        return reply.code(400).send({
          message:
            "Имя должно содержать от 3 до 24 допустимых символов",
        });
      }

      const name = parsed.data.name
        .normalize("NFC")
        .replace(/\s+/g, " ");

      if (
        /^(admin|administrator|system|support|бот|bot)$/iu
          .test(name)
      ) {
        return reply.code(400).send({
          message: "Это имя зарезервировано",
        });
      }

      try {
        const updated = await prisma.user.update({
          where: {
            id: userId,
          },

          data: {
            name,

            avatar: parsed.data.avatar,
          },

          select: {
            id: true,
            name: true,
            avatar: true,
          },
        });

        await dependencies.identityChanged?.(
          userId,
        );

        return {
          ...updated,

          avatar: asAvatar(updated.avatar),
        };
      } catch (error) {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2002"
        ) {
          return reply.code(409).send({
            message: "Имя уже используется",
          });
        }

        throw error;
      }
    },
  );

  app.get(
    "/api/platform/history",
    async (request, reply) => {
      const userId = await authenticate(request);

      if (!userId) {
        return reply.code(401).send({
          message: "Сессия недоступна",
        });
      }

      const parsed = pageSchema.safeParse(
        request.query,
      );

      if (!parsed.success) {
        return reply.code(400).send({
          message: "Некорректная пагинация",
        });
      }

      const {
        limit,
        offset,
        game,
      } = parsed.data;

      const where: Prisma.BetWhereInput = {
        userId,

        status: {
          not: "ACTIVE",
        },

        ...(game ? { game } : {}),
      };

      const [items, total] =
        await prisma.$transaction([
          prisma.bet.findMany({
            where,

            orderBy: [
              {
                createdAt: "desc",
              },
              {
                id: "desc",
              },
            ],

            skip: offset,

            take: limit,
          }),

          prisma.bet.count({ where }),
        ]);

      reply.header(
        "Cache-Control",
        "private, no-store",
      );

      return {
        items: await Promise.all(
          items.map((item) => toBetView(item)),
        ),

        total,

        limit,

        offset,
      };
    },
  );

  app.get(
    "/api/platform/ledger",
    async (request, reply) => {
      const userId = await authenticate(request);

      if (!userId) {
        return reply.code(401).send({
          message: "Сессия недоступна",
        });
      }

      const parsed = pageSchema.safeParse(
        request.query,
      );

      if (!parsed.success) {
        return reply.code(400).send({
          message: "Некорректная пагинация",
        });
      }

      const { limit, offset, game } = parsed.data;

      const where: Prisma.LedgerTransactionWhereInput = {
        userId,

        ...(game
          ? {
              bet: {
                is: {
                  game,
                },
              },
            }
          : {}),
      };

      const [items, total] =
        await prisma.$transaction([
          prisma.ledgerTransaction.findMany({
            where,

            orderBy: [
              {
                createdAt: "desc",
              },
              {
                id: "desc",
              },
            ],

            skip: offset,

            take: limit,
          }),

          prisma.ledgerTransaction.count({
            where,
          }),
        ]);

      reply.header(
        "Cache-Control",
        "private, no-store",
      );

      return {
        total,

        limit,

        offset,

        items: items.map((item) => ({
          id: item.id,

          betId: item.betId,

          kind: item.kind,

          delta: safeNumber(item.delta),

          balance: safeNumber(item.balance),

          createdAt: epoch(item.createdAt),
        })),
      };
    },
  );

  app.get(
    "/api/platform/overview",
    async (_request, reply) => {
      const rows =
        await prisma.$queryRaw<LeaderboardDatabaseRow[]>`
          SELECT
            u."id" AS id,
            u."name" AS name,
            u."avatar" AS avatar,

            SUM(b."stake") AS wagered,

            SUM(b."payout" - b."stake") AS profit,

            COUNT(b."id") AS bets,

            MAX(b."multiplier") AS multiplier

          FROM "User" u

          INNER JOIN "Bet" b
            ON b."userId" = u."id"

          WHERE u."isBot" = 0
            AND b."status" IN ('WON', 'LOST')

          GROUP BY
            u."id",
            u."name",
            u."avatar"

          ORDER BY
            profit DESC,
            wagered DESC,
            u."id" ASC

          LIMIT 50
        `;

      const leaderboard: LeaderboardRow[] =
        rows.map((item) => ({
          player: {
            id: item.id,

            name: item.name,

            avatar: asAvatar(item.avatar),
          },

          netProfit: safeNumber(item.profit),

          totalWagered: safeNumber(item.wagered),

          settledBets: safeNumber(item.bets),

          biggestMultiplier: safeNumber(
            item.multiplier,
          ),
        }));

      reply.header(
        "Cache-Control",
        "no-store",
      );

      return {
        online: dependencies.onlineCount(),

        botsOnline: dependencies.botCount(),

        leaderboard,
      };
    },
  );
}
