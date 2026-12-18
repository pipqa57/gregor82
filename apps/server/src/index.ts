import Fastify from "fastify";

import cors from "@fastify/cors";

import rateLimit from "@fastify/rate-limit";

import {
  z
} from "zod";

import {
  FAIR_VERSION,

  GAMES,

  RISKS,

  PLINKO_ROWS,

  WHEEL_SIZES,

  MIN_STAKE,

  MAX_STAKE,

  plinkoTable,

  wheelSectors
} from "@orbit/shared";

import {
  config
} from "./config";

import {
  db,

  initializeDatabase
} from "./db";

import {
  serialized,

  drainQueue
} from "./queue";

import {
  authenticate,

  createSession
} from "./sessions";

import {
  getFairProof,

  publicBet
} from "./state";

import {
  Gateway,

  failure
} from "./gateway";

async function main() {
  await initializeDatabase();

  const app = Fastify({
    logger: {
      level: config.NODE_ENV === "production"
        ? "info"
        : "warn",

      redact: [
        "req.headers.authorization",
        "req.headers.cookie"
      ]
    },

    bodyLimit: 64 * 1024,

    trustProxy: false
  });

  await app.register(cors, {
    origin: config.WEB_ORIGIN,

    methods: [
      "GET",
      "POST"
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization"
    ]
  });

  await app.register(rateLimit, {
    max: 120,

    timeWindow: "1 minute"
  });

  const gateway = new Gateway(
    app.server
  );

  async function authorize(
    authorization?: string
  ) {
    const match =
      authorization?.match(
        /^Bearer ([a-f0-9]{64})$/
      );

    return authenticate(
      match?.[1]
    );
  }

  app.get("/api/health", async () => {
    await db.$queryRaw`SELECT 1`;

    const crash = gateway.crash.snapshot();

    return {
      ok: true,

      application: "NEON ORBIT",

      version: "3.0.0",

      mode: "DEMO",

      games: GAMES,

      connections:
        gateway.io.engine.clientsCount,

      botsEnabled: config.BOTS_ENABLED,

      crashPhase: crash.phase,

      serverTime: Date.now()
    };
  });

  app.get("/api/config", async () => {
    return {
      mode: "DEMO",

      games: GAMES,

      risks: RISKS,

      fairVersion: FAIR_VERSION,

      minimumStake: MIN_STAKE,

      maximumStake: MAX_STAKE,

      faucetAmount:
        config.FAUCET_AMOUNT,

      faucetCooldown:
        config.FAUCET_COOLDOWN_MS,

      crash: {
        waitingMs: config.CRASH_WAIT_MS,

        endingMs: config.CRASH_END_MS,

        slots: 2,

        tickHz: 20
      },

      plinko: PLINKO_ROWS.map(rows => ({
        rows,

        risks: RISKS.map(risk => ({
          risk,

          multipliers: plinkoTable(
            rows,
            risk
          )
        }))
      })),

      wheel: WHEEL_SIZES.map(size => ({
        size,

        risks: RISKS.map(risk => ({
          risk,

          sectors: wheelSectors(
            size,
            risk
          )
        }))
      }))
    };
  });

  app.post(
    "/api/session",

    {
      config: {
        rateLimit: {
          max: 15,

          timeWindow: "1 minute"
        }
      }
    },

    async (_request, reply) => {
      const session = await serialized(
        createSession
      );

      reply.header(
        "Cache-Control",
        "no-store"
      );

      return reply.code(201).send(
        session
      );
    }
  );

  app.get(
    "/api/me",

    async (request, reply) => {
      const user = await authorize(
        request.headers.authorization
      );

      if (!user) {
        return reply.code(401).send({
          error: "UNAUTHORIZED"
        });
      }

      reply.header(
        "Cache-Control",
        "no-store"
      );

      return serialized(
        () => gateway.snapshot(user.id)
      );
    }
  );

  app.get(
    "/api/crash",

    async (_request, reply) => {
      reply.header(
        "Cache-Control",
        "no-store"
      );

      return gateway.crash.snapshot();
    }
  );

  app.get(
    "/api/history",

    async (request, reply) => {
      const user = await authorize(
        request.headers.authorization
      );

      if (!user) {
        return reply.code(401).send({
          error: "UNAUTHORIZED"
        });
      }

      const parameters = z.object({
        limit: z.coerce.number()
          .int()
          .min(1)
          .max(100)
          .default(30),

        offset: z.coerce.number()
          .int()
          .min(0)
          .max(1000000)
          .default(0)
      }).safeParse(request.query);

      if (!parameters.success) {
        return reply.code(400).send({
          error: "INVALID_PAGINATION"
        });
      }

      const {
        limit,
        offset
      } = parameters.data;

      const items = await db.bet.findMany({
        where: {
          userId: user.id,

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

        skip: offset,

        take: limit
      });

      return {
        items: items.map(publicBet),

        limit,

        offset
      };
    }
  );

  app.get<{
    Params: {
      roundId: string;
    };
  }>(
    "/api/fair/:roundId",

    async (request, reply) => {
      const user = await authorize(
        request.headers.authorization
      );

      if (!user) {
        return reply.code(401).send({
          error: "UNAUTHORIZED"
        });
      }

      try {
        return await getFairProof(
          user.id,

          request.params.roundId
        );
      } catch (error) {
        return reply.code(404).send(
          failure(error)
        );
      }
    }
  );

  app.get(
    "/api/ledger",

    async (request, reply) => {
      const user = await authorize(
        request.headers.authorization
      );

      if (!user) {
        return reply.code(401).send({
          error: "UNAUTHORIZED"
        });
      }

      const transactions =
        await db.ledgerTransaction.findMany({
          where: {
            userId: user.id
          },

          orderBy: {
            createdAt: "desc"
          },

          take: 100
        });

      return transactions.map(item => ({
        id: item.id,

        betId: item.betId,

        kind: item.kind,

        delta: Number(item.delta),

        balance: Number(item.balance),

        createdAt:
          item.createdAt.getTime()
      }));
    }
  );

  await gateway.start();

  await app.listen({
    host: config.SERVER_HOST,

    port: config.SERVER_PORT
  });

  console.log(
    [
      "",
      "NEON ORBIT 3.0",
      "",
      `Server: http://${config.SERVER_HOST}:${config.SERVER_PORT}`,
      `Web:    ${config.WEB_ORIGIN}`,
      "",
      "Mode: DEMO CREDITS",
      `Bots: ${config.BOTS_ENABLED ? "YES" : "NO"}`,
      `Fair: ${FAIR_VERSION}`,
      ""
    ].join("\n")
  );

  let stopping = false;

  async function shutdown() {
    if (stopping) return;

    stopping = true;

    await gateway.stop();

    await drainQueue();

    await app.close();

    await db.$disconnect();
  }

  process.once("SIGINT", () => {
    void shutdown()
      .catch(console.error);
  });

  process.once("SIGTERM", () => {
    void shutdown()
      .catch(console.error);
  });
}

main().catch(async error => {
  console.error(error);

  await db.$disconnect();

  process.exit(1);
});
