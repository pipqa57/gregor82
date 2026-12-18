import {
  Server
} from "socket.io";

import type {
  Server as HttpServer
} from "node:http";

import {
  ZodError
} from "zod";

import {
  commandSchema,

  chatSchema,

  type ClientToServerEvents,

  type ServerToClientEvents,

  type SocketData,

  type Command,

  type CommandReceipt,

  type Reply,

  type Snapshot,

  type LiveBet,

  type Game
} from "@orbit/shared";

import {
  config
} from "./config";

import {
  db,
  integer
} from "./db";

import {
  serialized
} from "./queue";

import {
  authenticate
} from "./sessions";

import {
  getPlayerState,

  getFairProof,

  chatHistory,

  addChatMessage,

  liveHistory,

  publicBet
} from "./state";

import {
  executePersonal
} from "./games";

import {
  CrashEngine
} from "./crash";

import {
  BotDirector
} from "./bots";

const publicErrors: Record<string, string> = {
  INSUFFICIENT_BALANCE:
    "Недостаточно демо-кредитов.",

  INVALID_STAKE:
    "Недопустимый размер ставки.",

  STAKE_LIMIT:
    "Превышен лимит ставки.",

  SLOT_ALREADY_USED:
    "На этом слоте уже есть ставка.",

  BET_ALREADY_SETTLED:
    "Ставка уже рассчитана.",

  NO_ACTIVE_BET:
    "Активная ставка не найдена.",

  ROUND_CHANGED:
    "Раунд уже сменился.",

  BETTING_CLOSED:
    "Приём ставок завершён.",

  CASHOUT_UNAVAILABLE:
    "Кэшаут сейчас недоступен.",

  CRASH_ALREADY_OCCURRED:
    "Полёт уже завершён.",

  STALE_NONCE:
    "Состояние игры изменилось. Обновите данные.",

  INVALID_SPLIT:
    "Эти числа не образуют допустимый сплит.",

  DUPLICATE_POSITION:
    "Объедините фишки одной позиции.",

  INVALID_POSITIONS:
    "Некорректная раскладка рулетки.",

  NO_ACTIVE_MINEFIELD:
    "Активная партия Mines не найдена.",

  MINES_ALREADY_ACTIVE:
    "Сначала завершите текущую партию.",

  STALE_MINE_REVISION:
    "Состояние поля уже изменилось.",

  CELL_ALREADY_OPENED:
    "Клетка уже открыта.",

  INVALID_CELL:
    "Некорректная клетка.",

  FAUCET_COOLDOWN:
    "Демо-кран ещё восстанавливается.",

  ROUND_NOT_AVAILABLE:
    "Раунд не завершён или недоступен.",

  REQUEST_ID_CONFLICT:
    "Этот идентификатор запроса уже использован.",

  IMPOSSIBLE_DICE_BET:
    "Измените порог броска.",

  RATE_LIMIT:
    "Слишком много запросов.",

  CHAT_COOLDOWN:
    "Подождите перед отправкой сообщения."
};

export function failure<T>(
  error: unknown
): Reply<T> {
  if (error instanceof ZodError) {
    return {
      ok: false,

      code: "INVALID_INPUT",

      message:
        "Некорректные параметры запроса."
    };
  }

  if (
    error instanceof Error &&
    Object.hasOwn(
      publicErrors,
      error.message
    )
  ) {
    return {
      ok: false,

      code: error.message,

      message:
        publicErrors[error.message]
    };
  }

  console.error("Gateway error:", error);

  return {
    ok: false,

    code: "INTERNAL_ERROR",

    message:
      "Не удалось выполнить операцию."
  };
}

type OrbitIO = Server<
  ClientToServerEvents,

  ServerToClientEvents,

  Record<string, never>,

  SocketData
>;

export class Gateway {
  readonly io: OrbitIO;

  readonly crash: CrashEngine;

  private readonly bots: BotDirector;

  private readonly chatTimes =
    new Map<string, number>();

  private readonly rates =
    new Map<
      string,
      {
        started: number;
        count: number;
      }
    >();

  constructor(
    server: HttpServer
  ) {
    this.io = new Server<
      ClientToServerEvents,

      ServerToClientEvents,

      Record<string, never>,

      SocketData
    >(server, {
      cors: {
        origin: config.WEB_ORIGIN,

        credentials: false
      },

      transports: [
        "websocket",
        "polling"
      ],

      maxHttpBufferSize: 64 * 1024,

      pingInterval: 10000,

      pingTimeout: 10000,

      allowRequest(request, callback) {
        const origin =
          request.headers.origin;

        callback(
          null,

          !origin ||
          origin === config.WEB_ORIGIN
        );
      }
    });

    this.crash = new CrashEngine({
      onTick: state => {
        this.io.volatile.emit(
          "crash:tick",
          state
        );
      },

      onBoom: state => {
        this.io.emit(
          "crash:boom",
          state
        );
      },

      onSettled: ids =>
        this.publishSettled(ids)
    });

    this.bots = new BotDirector({
      crash: () =>
        this.crash.snapshot(),

      command: (userId, command) =>
        this.command(
          userId,
          command
        ),

      chat: message => {
        this.io.emit(
          "chat:message",
          message
        );
      }
    });
  }

  async start() {
    await this.crash.start();

    this.registerSockets();

    await this.bots.start();
  }

  async stop() {
    this.bots.stop();

    this.crash.stop();

    this.io.disconnectSockets(true);

    this.io.engine.close();
  }

  private checkRate(
    userId: string
  ) {
    const now = Date.now();

    const current =
      this.rates.get(userId);

    if (
      !current ||
      now - current.started >= 1000
    ) {
      this.rates.set(userId, {
        started: now,

        count: 1
      });

      return;
    }

    current.count++;

    if (
      current.count >
      config.RATE_LIMIT_PER_SECOND
    ) {
      throw new Error("RATE_LIMIT");
    }
  }

  async snapshot(
    userId: string
  ): Promise<Snapshot> {
    const player = await getPlayerState(
      userId
    );

    const [chat, feed] = await Promise.all([
      chatHistory(),

      liveHistory()
    ]);

    return {
      player,

      crash: this.crash.snapshot(),

      chat,

      feed,

      serverTime: Date.now()
    };
  }

  private async syncPlayer(
    userId: string
  ) {
    if (
      !this.io.sockets.adapter.rooms.has(userId)
    ) {
      return;
    }

    const player = await getPlayerState(
      userId
    );

    this.io.to(userId).emit(
      "player:state",
      player
    );
  }

  private async publishSettled(
    ids: string[]
  ) {
    if (!ids.length) return;

    const bets = await db.bet.findMany({
      where: {
        id: {
          in: ids
        },

        status: {
          not: "ACTIVE"
        }
      },

      include: {
        round: true,

        user: {
          select: {
            name: true,

            isBot: true
          }
        }
      }
    });

    const changedUsers = new Set<string>();

    for (const bet of bets) {
      changedUsers.add(bet.userId);

      this.io.to(bet.userId).emit(
        "game:settled",

        publicBet(bet)
      );

      if (
        bet.status === "REFUNDED"
      ) {
        continue;
      }

      const event: LiveBet = {
        id: bet.id,

        userId: bet.userId,

        name: bet.user.name,

        isBot: bet.user.isBot,

        game: bet.round.game as Game,

        stake: integer(bet.stake),

        payout: integer(bet.payout),

        multiplier: integer(
          bet.multiplier
        ),

        time:
          bet.settledAt?.getTime() ??
          Date.now()
      };

      this.io.emit(
        "live:bet",
        event
      );
    }

    for (const userId of changedUsers) {
      await this.syncPlayer(userId);
    }
  }

  async command(
    userId: string,
    raw: Command
  ): Promise<CommandReceipt> {
    const command = commandSchema.parse(raw);

    return serialized(async () => {
      const receipt =
        command.type === "CRASH_BET" ||
        command.type === "CRASH_CASHOUT"
          ? await this.crash.execute(
              userId,
              command
            )
          : await executePersonal(
              userId,
              command
            );

      if (
        receipt.betId &&
        !receipt.replayed
      ) {
        const bet = await db.bet.findUnique({
          where: {
            id: receipt.betId
          },

          select: {
            status: true
          }
        });

        if (
          bet &&
          bet.status !== "ACTIVE"
        ) {
          await this.publishSettled([
            receipt.betId
          ]);

          return receipt;
        }
      }

      await this.syncPlayer(userId);

      return receipt;
    });
  }

  private registerSockets() {
    this.io.use((socket, next) => {
      void authenticate(
        socket.handshake.auth.token
      )
        .then(user => {
          if (!user) {
            next(
              new Error("UNAUTHORIZED")
            );

            return;
          }

          socket.data.userId = user.id;

          socket.data.name = user.name;

          next();
        })
        .catch(() => {
          next(
            new Error("AUTH_FAILED")
          );
        });
    });

    this.io.on("connection", socket => {
      const userId = socket.data.userId;

      void socket.join(userId);

      const sendSnapshot = () => {
        void serialized(
          () => this.snapshot(userId)
        )
          .then(snapshot => {
            socket.emit(
              "session:snapshot",
              snapshot
            );
          })
          .catch(() => {
            socket.emit(
              "server:error",

              "Не удалось получить состояние."
            );
          });
      };

      sendSnapshot();

      socket.on("session:sync", () => {
        try {
          this.checkRate(userId);

          sendSnapshot();
        } catch {
          socket.emit(
            "server:error",

            "Слишком много запросов."
          );
        }
      });

      socket.on("game:command", (raw, ack) => {
        if (typeof ack !== "function") {
          return;
        }

        try {
          this.checkRate(userId);

          void this.command(
            userId,
            raw
          )
            .then(data => {
              ack({
                ok: true,
                data
              });
            })
            .catch(error => {
              ack(
                failure(error)
              );
            });
        } catch (error) {
          ack(
            failure(error)
          );
        }
      });

      socket.on("fair:verify", (id, ack) => {
        if (typeof ack !== "function") {
          return;
        }

        try {
          this.checkRate(userId);

          void getFairProof(
            userId,
            id
          )
            .then(data => {
              ack({
                ok: true,
                data
              });
            })
            .catch(error => {
              ack(
                failure(error)
              );
            });
        } catch (error) {
          ack(
            failure(error)
          );
        }
      });

      socket.on("chat:send", (raw, ack) => {
        if (typeof ack !== "function") {
          return;
        }

        try {
          this.checkRate(userId);

          const text = chatSchema.parse(raw);

          const last =
            this.chatTimes.get(userId) ?? 0;

          if (Date.now() - last < 1200) {
            throw new Error("CHAT_COOLDOWN");
          }

          this.chatTimes.set(
            userId,
            Date.now()
          );

          void serialized(
            () => addChatMessage(
              userId,
              text
            )
          )
            .then(message => {
              this.io.emit(
                "chat:message",
                message
              );

              ack({
                ok: true,
                data: message
              });
            })
            .catch(error => {
              ack(
                failure(error)
              );
            });
        } catch (error) {
          ack(
            failure(error)
          );
        }
      });

      socket.on("clock:ping", ack => {
        if (typeof ack !== "function") {
          return;
        }

        try {
          this.checkRate(userId);

          ack(Date.now());
        } catch {
          return;
        }
      });

      socket.on("disconnect", () => {
        if (
          !this.io.sockets.adapter.rooms.has(
            userId
          )
        ) {
          this.rates.delete(userId);

          this.chatTimes.delete(userId);
        }
      });
    });
  }
}
