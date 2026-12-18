import express from "express";
import next from "next";

import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

import { Server } from "socket.io";
import { ZodError } from "zod";

import {
  type ServerEvents,
  type ClientEvents,
  type ChatMessage,
  type Player
} from "../shared/contracts";

import {
  getUser,
  playerState,
  serial,
  db
} from "./database";

import {
  actionSchema,
  personalGame,
  getProof
} from "./games";

import { CrashEngine } from "./crash";

interface SocketData {
  userId: string;
  name: string;
}

function message(error: unknown): string {
  if (error instanceof ZodError) {
    return "Некорректные параметры запроса";
  }

  if (error instanceof Error) {
    if (
      error.message.includes("Prisma") ||
      error.message.includes("Unique constraint")
    ) {
      return "Операция уже выполнена или недоступна";
    }

    return error.message;
  }

  return "Внутренняя ошибка";
}

async function main() {
  const dev = process.env.NODE_ENV !== "production";

  const application = next({ dev });

  await application.prepare();

  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? "127.0.0.1";

  const app = express();
  const http = createServer(app);

  const io = new Server<
    ClientEvents,
    ServerEvents,
    Record<string, never>,
    SocketData
  >(http, {
    maxHttpBufferSize: 16_384,

    allowRequest(req, callback) {
      const origin = req.headers.origin;

      if (!origin) {
        callback(null, true);
        return;
      }

      try {
        const parsed = new URL(origin);

        callback(
          null,
          parsed.host === req.headers.host &&
          ["localhost", "127.0.0.1"].includes(parsed.hostname)
        );
      } catch {
        callback(null, false);
      }
    }
  });

  const chat: ChatMessage[] = [];

  const published = new Set<string>();

  function publish(player: Player) {
    const bet = player.history[0];

    if (
      !bet ||
      published.has(bet.id) ||
      bet.status !== "WON"
    ) {
      return;
    }

    published.add(bet.id);

    if (published.size > 1000) {
      const first = published.values().next().value;

      if (first) published.delete(first);
    }

    io.emit("live:bet", {
      userId: player.id,
      betId: bet.id,
      name: player.name,
      game: bet.game,
      amount: bet.amount,
      payout: bet.payout,
      multiplier: bet.multiplier
    });
  }

  async function sync(userId: string, live = false) {
    const player = await playerState(userId);

    io.to(userId).emit("player:state", player);

    if (live) publish(player);

    return player;
  }

  const crash = new CrashEngine(
    (state, boom) => {
      io.emit("crash:tick", state);

      if (boom) {
        io.emit("crash:boom", state);
      }
    },

    async users => {
      for (const id of users) {
        await sync(id, true);
      }
    }
  );

  await crash.start();

  io.use((socket, done) => {
    const token = socket.handshake.auth.token;

    if (typeof token !== "string") {
      done(new Error("Отсутствует токен"));
      return;
    }

    void serial(() => getUser(token))
      .then(user => {
        socket.data.userId = user.id;
        socket.data.name = user.name;
        done();
      })
      .catch(() => done(new Error("Ошибка авторизации")));
  });

  io.on("connection", socket => {
    const userId = socket.data.userId;

    void socket.join(userId);

    let lastChat = 0;
    let count = 0;
    let windowStart = Date.now();

    function allowed() {
      const now = Date.now();

      if (now - windowStart >= 1000) {
        count = 0;
        windowStart = now;
      }

      count++;
      return count <= 20;
    }

    socket.emit("crash:tick", crash.snapshot());
    socket.emit("chat:history", chat);

    void serial(() => sync(userId)).catch(console.error);

    socket.on("player:sync", () => {
      if (!allowed()) return;

      void serial(() => sync(userId)).catch(console.error);
    });

    socket.on("bet:place", (raw, ack) => {
      if (typeof ack !== "function") return;

      if (!allowed()) {
        ack({ ok: false, error: "Слишком много запросов" });
        return;
      }

      void serial(async () => {
        const action = actionSchema.parse(raw);

        if (
          action.type === "crash" ||
          action.type === "cashout"
        ) {
          await crash.handle(userId, action);
        } else {
          await personalGame(userId, action);
        }

        const player = await sync(userId, true);

        if (action.type === "roulette") {
          const bet = player.history.find(
            b => b.game === "ROULETTE"
          );

          if (bet) {
            socket.emit("roulette:spin", bet);
          }
        }

        return player;
      })
        .then(data => ack({ ok: true, data }))
        .catch(error => {
          ack({ ok: false, error: message(error) });
        });
    });

    socket.on("fair:verify", (id, ack) => {
      if (typeof ack !== "function") return;

      if (!allowed()) {
        ack({ ok: false, error: "Слишком много запросов" });
        return;
      }

      void getProof(userId, id)
        .then(data => ack({ ok: true, data }))
        .catch(error => {
          ack({ ok: false, error: message(error) });
        });
    });

    socket.on("chat:send", raw => {
      if (typeof raw !== "string") return;

      const text = raw.trim();

      if (
        !text ||
        text.length > 180 ||
        Date.now() - lastChat < 1000
      ) {
        return;
      }

      lastChat = Date.now();

      const item: ChatMessage = {
        id: randomUUID(),
        name: socket.data.name,
        text,
        time: Date.now()
      };

      chat.push(item);

      if (chat.length > 60) chat.shift();

      io.emit("chat:message", item);
    });
  });

  app.get("/api/health", async (_req, res) => {
    try {
      await db.$queryRaw`SELECT 1`;

      res.json({
        ok: true,
        mode: "demo",
        players: io.engine.clientsCount
      });
    } catch {
      res.status(503).json({ ok: false });
    }
  });

  const handler = application.getRequestHandler();

  app.all("*", (req, res) => {
    void handler(req, res);
  });

  http.listen(port, host, () => {
    console.log(`NEON ORBIT → http://${host}:${port}`);
  });
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
