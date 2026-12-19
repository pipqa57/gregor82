import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import {
  io,
  type Socket,
} from "socket.io-client";

import { randomUUID } from "node:crypto";

import {
  verifyRound,
  type BetView,
  type ClientToServerEvents,
  type Command,
  type CommandReceipt,
  type FairProof,
  type Reply,
  type ServerToClientEvents,
  type Snapshot,
} from "@orbit/shared";

const SERVER_URL =
  process.env.QA_SERVER_URL ??
  "http://127.0.0.1:4100";

type TestSocket = Socket<
  ServerToClientEvents,
  ClientToServerEvents
>;

interface TestSession {
  token: string;
  userId: string;
  name: string;
}

async function request<T>(
  path: string,
  token?: string,
  method = "GET",
): Promise<T> {
  const response = await fetch(
    `${SERVER_URL}${path}`,
    {
      method,
      headers: token
        ? {
            Authorization: `Bearer ${token}`,
          }
        : {},
    },
  );

  if (!response.ok) {
    throw new Error(
      `${method} ${path}: ${response.status} ` +
      `${await response.text()}`,
    );
  }

  return response.json() as Promise<T>;
}

async function connect(
  token: string,
): Promise<TestSocket> {
  const socket: TestSocket = io(
    SERVER_URL,
    {
      auth: { token },

      transports: ["websocket"],

      forceNew: true,

      reconnection: false,

      autoConnect: false,
    },
  );

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.disconnect();

      reject(
        new Error("Timeout подключения QA Socket"),
      );
    }, 8_000);

    socket.once(
      "session:snapshot",
      () => {
        clearTimeout(timeout);
        resolve();
      },
    );

    socket.once(
      "connect_error",
      (error) => {
        clearTimeout(timeout);

        socket.disconnect();

        reject(error);
      },
    );

    socket.connect();
  });

  return socket;
}

function command(
  socket: TestSocket,
  value: Command,
): Promise<Reply<CommandReceipt>> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(
        new Error("Timeout game:command"),
      );
    }, 8_000);

    socket.emit(
      "game:command",
      value,
      (reply) => {
        clearTimeout(timeout);
        resolve(reply);
      },
    );
  });
}

describe("Cyber Slots — server settlement", () => {
  let session: TestSession;

  let socket: TestSocket;

  beforeEach(async () => {
    session = await request<TestSession>(
      "/api/session",
      undefined,
      "POST",
    );

    socket = await connect(session.token);
  });

  afterEach(() => {
    socket?.disconnect();
  });

  it("проводит одно атомарное вращение", async () => {
    const before = await request<Snapshot>(
      "/api/me",
      session.token,
    );

    const amount = 1000;

    const result = await command(socket, {
      type: "SLOTS_SPIN",
      requestId: randomUUID(),
      nonce: before.player.seed.nonce,
      amount,
    });

    if (!result.ok) {
      throw new Error(result.message);
    }

    const after = await request<Snapshot>(
      "/api/me",
      session.token,
    );

    const bet = after.player.history.find(
      (item) => item.id === result.data.betId,
    );

    expect(bet).toBeDefined();

    expect(bet?.game).toBe("SLOTS");

    expect(bet?.stake).toBe(amount);

    expect(after.player.balance).toBe(
      before.player.balance -
        amount +
        bet!.payout,
    );

    expect(after.player.seed.nonce).toBe(
      before.player.seed.nonce + 1,
    );

    expect(after.player.seed.commitment).not.toBe(
      before.player.seed.commitment,
    );
  });

  it("не создаёт вторую ставку при повторе requestId", async () => {
    const before = await request<Snapshot>(
      "/api/me",
      session.token,
    );

    const input = {
      type: "SLOTS_SPIN",
      requestId: randomUUID(),
      nonce: before.player.seed.nonce,
      amount: 1000,
    } as const;

    const replies = await Promise.all([
      command(socket, input),
      command(socket, input),
    ]);

    expect(
      replies.every((reply) => reply.ok),
    ).toBe(true);

    const first = replies[0]!;
    const second = replies[1]!;

    if (!first.ok || !second.ok) {
      throw new Error(
        "Повторная команда не распознана",
      );
    }

    expect(first.data.betId).toBe(
      second.data.betId,
    );

    expect(first.data.roundId).toBe(
      second.data.roundId,
    );

    expect(
      replies.filter(
        (reply) =>
          reply.ok &&
          reply.data.replayed,
      ),
    ).toHaveLength(1);

    const after = await request<Snapshot>(
      "/api/me",
      session.token,
    );

    expect(after.player.seed.nonce).toBe(
      before.player.seed.nonce + 1,
    );

    const matching = after.player.history.filter(
      (bet) => bet.id === first.data.betId,
    );

    expect(matching).toHaveLength(1);

    expect(after.player.balance).toBe(
      before.player.balance -
        input.amount +
        matching[0]!.payout,
    );
  });

  it("отклоняет изменение payload при том же requestId", async () => {
    const snapshot = await request<Snapshot>(
      "/api/me",
      session.token,
    );

    const requestId = randomUUID();

    const first = await command(socket, {
      type: "SLOTS_SPIN",
      requestId,

      nonce: snapshot.player.seed.nonce,

      amount: 1000,
    });

    expect(first.ok).toBe(true);

    const second = await command(socket, {
      type: "SLOTS_SPIN",
      requestId,

      nonce: snapshot.player.seed.nonce,

      amount: 2000,
    });

    expect(second.ok).toBe(false);

    const after = await request<Snapshot>(
      "/api/me",
      session.token,
    );

    expect(after.player.seed.nonce).toBe(
      snapshot.player.seed.nonce + 1,
    );
  });

  it("не проводит две разные команды с одним nonce", async () => {
    const snapshot = await request<Snapshot>(
      "/api/me",
      session.token,
    );

    const nonce = snapshot.player.seed.nonce;

    const replies = await Promise.all([
      command(socket, {
        type: "SLOTS_SPIN",
        requestId: randomUUID(),
        nonce,
        amount: 1000,
      }),
      command(socket, {
        type: "SLOTS_SPIN",
        requestId: randomUUID(),
        nonce,
        amount: 1000,
      }),
    ]);

    expect(
      replies.filter((reply) => reply.ok),
    ).toHaveLength(1);

    expect(
      replies.filter((reply) => !reply.ok),
    ).toHaveLength(1);

    const after = await request<Snapshot>(
      "/api/me",
      session.token,
    );

    expect(after.player.seed.nonce).toBe(
      nonce + 1,
    );
  });

  it("воспроизводит результат через FairProof", async () => {
    const before = await request<Snapshot>(
      "/api/me",
      session.token,
    );

    const reply = await command(socket, {
      type: "SLOTS_SPIN",
      requestId: randomUUID(),
      nonce: before.player.seed.nonce,
      amount: 1000,
    });

    if (!reply.ok || !reply.data.roundId) {
      throw new Error(
        "Раунд не был создан",
      );
    }

    const proof = await request<FairProof>(
      `/api/fair/${reply.data.roundId}`,
      session.token,
    );

    const verification = verifyRound(
      proof,
      before.player.seed.commitment,
    );

    expect(verification.hashMatches).toBe(true);

    expect(verification.resultMatches).toBe(true);

    expect(
      verification.priorCommitmentMatches,
    ).toBe(true);

    expect(verification.valid).toBe(true);
  });

  it("сохраняет результат после переподключения", async () => {
    const before = await request<Snapshot>(
      "/api/me",
      session.token,
    );

    const reply = await command(socket, {
      type: "SLOTS_SPIN",
      requestId: randomUUID(),
      nonce: before.player.seed.nonce,
      amount: 1000,
    });

    if (!reply.ok) {
      throw new Error(reply.message);
    }

    socket.disconnect();

    socket = await connect(session.token);

    const history = await request<{
      items: BetView[];
    }>(
      "/api/history?limit=30&offset=0",
      session.token,
    );

    const matching = history.items.filter(
      (bet) => bet.id === reply.data.betId,
    );

    expect(matching).toHaveLength(1);

    expect(matching[0]?.result?.game).toBe(
      "SLOTS",
    );
  });
});
