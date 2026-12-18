import {
  io,
  type Socket,
} from "socket.io-client";

import type {
  Command,
  CommandReceipt,
  ClientToServerEvents,
  ServerToClientEvents,
  Snapshot,
  Reply,
} from "@orbit/shared";

const URL =
  process.env.QA_SERVER_URL ??
  "http://127.0.0.1:4100";

interface Session {
  token: string;
  userId: string;
  name: string;
}

export async function createTestClient() {
  const response = await fetch(
    `${URL}/api/session`,
    {
      method: "POST",
    },
  );

  if (!response.ok) {
    throw new Error(
      `Ошибка сессии: ${response.status}`,
    );
  }

  const session =
    await response.json() as Session;

  const socket: Socket<
    ServerToClientEvents,
    ClientToServerEvents
  > = io(URL, {
    auth: {
      token: session.token,
    },

    autoConnect: false,

    reconnection: false,

    transports: ["websocket"],

    extraHeaders: {
      Origin: "http://127.0.0.1:3100",
    },
  });

  const snapshot = await new Promise<Snapshot>(
    (resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(
          new Error("Нет session:snapshot"),
        );
      }, 7000);

      socket.once("session:snapshot", (value) => {
        clearTimeout(timeout);

        resolve(value);
      });

      socket.once("connect_error", (error) => {
        clearTimeout(timeout);

        reject(error);
      });

      socket.connect();
    },
  );

  async function command(
    input: Command,
  ): Promise<Reply<CommandReceipt>> {
    return new Promise((resolve, reject) => {
      socket.timeout(6000).emit(
        "game:command",

        input,

        (
          error: Error | null,

          reply: Reply<CommandReceipt>,
        ) => {
          if (error) {
            reject(error);

            return;
          }

          resolve(reply);
        },
      );
    });
  }

  async function me(): Promise<Snapshot> {
    const result = await fetch(
      `${URL}/api/me`,
      {
        headers: {
          Authorization:
            `Bearer ${session.token}`,
        },
      },
    );

    if (!result.ok) {
      throw new Error(
        `Ошибка /api/me: ${result.status}`,
      );
    }

    return await result.json() as Snapshot;
  }

  async function ledger() {
    const result = await fetch(
      `${URL}/api/ledger`,
      {
        headers: {
          Authorization:
            `Bearer ${session.token}`,
        },
      },
    );

    if (!result.ok) {
      throw new Error(
        `Ошибка /api/ledger: ${result.status}`,
      );
    }

    return result.json();
  }

  return {
    socket,

    session,

    snapshot,

    command,

    me,

    ledger,

    close() {
      socket.disconnect();
    },
  };
}
