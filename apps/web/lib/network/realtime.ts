import {
  io,
  type Socket,
} from "socket.io-client";

import {
  commandSchema,
  chatSchema,

  type ClientToServerEvents,
  type ServerToClientEvents,

  type Command,
  type CommandReceipt,

  type CrashCommand,
  type PersonalCommand,

  type Reply,
} from "@orbit/shared";

import {
  ensureSession,
  SERVER_URL,
} from "./api";

import { serverClock } from "./clock";

import { useOrbit } from "@/stores/orbit";

import {
  rememberPlayerSeed,
} from "@/lib/presentation/commitments";

import { sound } from "@/lib/audio/SoundEngine";

type OrbitSocket = Socket<
  ServerToClientEvents,
  ClientToServerEvents
>;

type DistributedOmit<
  T,
  K extends PropertyKey,
> = T extends unknown
  ? Omit<T, K>
  : never;

export type PersonalInput = DistributedOmit<
  PersonalCommand,
  "requestId" | "nonce"
>;

export type CrashInput = DistributedOmit<
  CrashCommand,
  "requestId"
>;

let socket: OrbitSocket | null = null;

let connectionGeneration = 0;

let clockInterval:
  | ReturnType<typeof setInterval>
  | undefined;

let presentationTimer:
  | ReturnType<typeof setInterval>
  | undefined;

let reconnectTimer:
  | ReturnType<typeof setTimeout>
  | undefined;

let personalQueue: Promise<void> =
  Promise.resolve();

const pendingCrashKeys = new Set<string>();

const unresolved = new Map<
  string,
  Command
>();

function connectedSocket(): OrbitSocket {
  if (
    !socket ||
    !socket.connected ||
    useOrbit.getState().connection !== "ONLINE"
  ) {
    throw new Error(
      "Нет синхронизированного подключения",
    );
  }

  return socket;
}

function measureClock(
  currentSocket: OrbitSocket,
): void {
  if (!currentSocket.connected) {
    return;
  }

  const sentAt = serverClock.sentAt();

  currentSocket
    .timeout(4000)
    .emit(
      "clock:ping",
      (error, serverTime) => {
        if (
          !error &&
          typeof serverTime === "number"
        ) {
          serverClock.sample(
            sentAt,
            serverTime,
          );
        }
      },
    );
}

function commandWithNonce(
  input: PersonalInput,
): Command {
  const player = useOrbit.getState().player;

  if (!player) {
    throw new Error(
      "Состояние игрока ещё не загружено",
    );
  }

  rememberPlayerSeed(player);

  const requestId = crypto.randomUUID();

  const usesNonce =
    input.type === "ROULETTE_SPIN" ||
    input.type === "PLINKO_DROP" ||
    input.type === "MINES_START" ||
    input.type === "WHEEL_SPIN" ||
    input.type === "DICE_ROLL";

  return commandSchema.parse({
    ...input,

    requestId,

    ...(usesNonce
      ? {
          nonce: player.seed.nonce,
        }
      : {}),
  });
}

function sendOnce(
  command: Command,
): Promise<Reply<CommandReceipt>> {
  const active = connectedSocket();

  return new Promise((resolve, reject) => {
    active
      .timeout(5000)
      .emit(
        "game:command",
        command,

        (error, reply) => {
          if (error || !reply) {
            reject(
              new Error(
                "Не получено подтверждение сервера",
              ),
            );

            return;
          }

          resolve(reply);
        },
      );
  });
}

async function sendCommand(
  command: Command,
): Promise<CommandReceipt> {
  const state = useOrbit.getState();

  state.changePending(1);

  unresolved.set(
    command.requestId,
    command,
  );

  try {
    let reply: Reply<CommandReceipt>;

    try {
      reply = await sendOnce(command);
    } catch {
      if (
        !socket?.connected ||
        useOrbit.getState().connection !== "ONLINE"
      ) {
        throw new Error(
          "Соединение потеряно. Проверяем состояние ставки.",
        );
      }

      // Повторяем исключительно ту же транзакцию.
      reply = await sendOnce(command);
    }

    unresolved.delete(command.requestId);

    if (!reply.ok) {
      socket?.emit("session:sync");

      throw new Error(reply.message);
    }

    if (reply.data.replayed) {
      socket?.emit("session:sync");
    }

    return reply.data;
  } catch (error) {
    if (unresolved.has(command.requestId)) {
      socket?.emit("session:sync");
    }

    throw error;
  } finally {
    useOrbit.getState().changePending(-1);
  }
}

async function reconcileUnresolved(): Promise<void> {
  const entries = [...unresolved.values()];

  for (const command of entries) {
    if (!socket?.connected) {
      return;
    }

    // После reconnect не выполняем потенциально новую
    // игровую операцию автоматически.
    //
    // Сначала запрашиваем авторитетное состояние.
    // Повтор с тем же requestId возможен явно.
    useOrbit.getState().notify(
      `Проверьте историю операции ${command.requestId.slice(0, 8)}`,
      "info",
    );
  }

  if (entries.length > 0) {
    socket?.emit("session:sync");
  }
}

export function unresolvedCommands(): Command[] {
  return [...unresolved.values()];
}

export async function retryUnresolved(
  requestId: string,
): Promise<CommandReceipt> {
  const command = unresolved.get(requestId);

  if (!command) {
    throw new Error(
      "Операция уже подтверждена",
    );
  }

  const player = useOrbit.getState().player;

  if (!player) {
    throw new Error(
      "Сессия не синхронизирована",
    );
  }

  if (
    "roundId" in command &&
    (
      command.type === "CRASH_BET" ||
      command.type === "CRASH_CASHOUT"
    ) &&
    useOrbit.getState().crash?.roundId !==
      command.roundId
  ) {
    unresolved.delete(requestId);

    throw new Error(
      "Этот раунд уже завершён. Проверьте историю.",
    );
  }

  return sendCommand(command);
}

export function sendPersonal(
  input: PersonalInput,
): Promise<CommandReceipt> {
  const generation = connectionGeneration;

  const task = personalQueue.then(
    async () => {
      if (
        generation !== connectionGeneration
      ) {
        throw new Error(
          "Сессия была переподключена",
        );
      }

      connectedSocket();

      const command = commandWithNonce(input);

      return sendCommand(command);
    },
  );

  personalQueue = task.then(
    () => undefined,
    () => undefined,
  );

  return task;
}

export async function sendCrash(
  input: CrashInput,
): Promise<CommandReceipt> {
  const state = useOrbit.getState();

  const crash = state.crash;

  if (
    !crash ||
    crash.roundId !== input.roundId
  ) {
    throw new Error(
      "Раунд уже изменился",
    );
  }

  if (
    input.type === "CRASH_BET" &&
    crash.phase !== "WAITING"
  ) {
    throw new Error(
      "Приём ставок завершён",
    );
  }

  if (
    input.type === "CRASH_CASHOUT" &&
    crash.phase !== "FLYING"
  ) {
    throw new Error(
      "Вывод сейчас недоступен",
    );
  }

  const key =
    `${input.type}:${input.roundId}:${input.slot}`;

  if (pendingCrashKeys.has(key)) {
    throw new Error(
      "Операция уже отправлена",
    );
  }

  pendingCrashKeys.add(key);

  try {
    const command = commandSchema.parse({
      ...input,
      requestId: crypto.randomUUID(),
    });

    return await sendCommand(command);
  } finally {
    pendingCrashKeys.delete(key);
  }
}

export async function requestFaucet(): Promise<CommandReceipt> {
  return sendCommand({
    type: "FAUCET",
    requestId: crypto.randomUUID(),
  });
}

export async function changeClientSeed(
  clientSeed: string,
): Promise<CommandReceipt> {
  const task = personalQueue.then(() =>
    sendCommand(
      commandSchema.parse({
        type: "SET_CLIENT_SEED",

        clientSeed: clientSeed.trim(),

        requestId: crypto.randomUUID(),
      }),
    ),
  );

  personalQueue = task.then(
    () => undefined,
    () => undefined,
  );

  return task;
}

export async function sendChat(
  text: string,
): Promise<void> {
  const active = connectedSocket();

  const normalized = text.trim();

  if (
    normalized.length < 1 ||
    normalized.length > 200
  ) {
    throw new Error(
      "Сообщение должно содержать от 1 до 200 символов",
    );
  }

  // Поддерживаем обе формы Zod-контракта:
  // текст и объект с полем text.
  const parsedText = chatSchema.safeParse(
    normalized,
  );

  const parsedObject = chatSchema.safeParse({
    text: normalized,
  });

  if (!parsedText.success && !parsedObject.success) {
    throw new Error(
      "Недопустимый формат сообщения",
    );
  }

  await new Promise<void>((resolve, reject) => {
    active
      .timeout(5000)
      .emit(
        "chat:send",
        normalized,

        (error, reply) => {
          if (error || !reply) {
            reject(
              new Error(
                "Сообщение не подтверждено",
              ),
            );

            return;
          }

          if (!reply.ok) {
            reject(new Error(reply.message));
            return;
          }

          useOrbit
            .getState()
            .receiveChat(reply.data);

          resolve();
        },
      );
  });
}

export async function connectRealtime(): Promise<void> {
  const generation = ++connectionGeneration;

  useOrbit
    .getState()
    .setConnection("CONNECTING");

  try {
    const session = await ensureSession();

    if (generation !== connectionGeneration) {
      return;
    }

    if (socket) {
      socket.removeAllListeners();
      socket.disconnect();
    }

    const active: OrbitSocket = io(
      SERVER_URL,
      {
        auth: {
          token: session.token,
        },

        autoConnect: false,

        reconnection: true,
        reconnectionDelay: 500,
        reconnectionDelayMax: 5000,

        timeout: 10000,
      },
    );

    socket = active;

    let needsReconciliation = false;

    active.on("connect", () => {
      useOrbit
        .getState()
        .setConnection("CONNECTING");

      serverClock.reset();

      measureClock(active);
    });

    active.on(
      "session:snapshot",
      (snapshot) => {
        useOrbit
          .getState()
          .applySnapshot(snapshot);

        measureClock(active);

        if (needsReconciliation) {
          needsReconciliation = false;
          void reconcileUnresolved();
        }
      },
    );

    active.on("player:state", (player) => {
      useOrbit
        .getState()
        .applyPlayer(player);
    });

    active.on("crash:tick", (crash) => {
      useOrbit
        .getState()
        .applyCrash(crash);
    });

    active.on("crash:boom", (crash) => {
      useOrbit
        .getState()
        .applyCrash(crash);
    });

    active.on("game:settled", (bet) => {
      useOrbit
        .getState()
        .receiveSettlement(bet);
    });

    active.on("live:bet", (bet) => {
      useOrbit
        .getState()
        .receiveFeed(bet);
    });

    active.on(
      "chat:message",
      (message) => {
        useOrbit
          .getState()
          .receiveChat(message);
      },
    );

    active.on("server:error", (message) => {
      useOrbit
        .getState()
        .notify(message, "error");
    });

    active.on("disconnect", () => {
      needsReconciliation = true;

      sound.stopEngine();

      useOrbit
        .getState()
        .setConnection("RECONNECTING");
    });

    active.on("connect_error", (error) => {
      useOrbit
        .getState()
        .setConnection(
          "RECONNECTING",
          error.message,
        );
    });

    active.connect();

    clearInterval(clockInterval);
    clearInterval(presentationTimer);

    clockInterval = setInterval(() => {
      measureClock(active);
    }, 10000);

    presentationTimer = setInterval(() => {
      const state = useOrbit.getState();

      if (state.jobs.length > 0) {
        state.updatePresentations(
          serverClock.now(),
        );
      }
    }, 32);
  } catch (error) {
    if (generation !== connectionGeneration) {
      return;
    }

    useOrbit.getState().setConnection(
      "OFFLINE",
      error instanceof Error
        ? error.message
        : "Сервер недоступен",
    );

    clearTimeout(reconnectTimer);

    reconnectTimer = setTimeout(() => {
      if (
        generation === connectionGeneration
      ) {
        void connectRealtime();
      }
    }, 4000);
  }
}

export function refreshRealtime(): void {
  if (socket?.connected) {
    socket.emit("session:sync");

    measureClock(socket);
  } else {
    socket?.connect();
  }

  useOrbit
    .getState()
    .updatePresentations(
      serverClock.now(),
    );
}

export function disconnectRealtime(): void {
  connectionGeneration++;

  clearInterval(clockInterval);
  clearInterval(presentationTimer);
  clearTimeout(reconnectTimer);

  socket?.removeAllListeners();
  socket?.disconnect();

  socket = null;

  sound.stopEngine();
}
