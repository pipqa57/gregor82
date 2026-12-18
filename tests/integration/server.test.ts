import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import { randomUUID } from "node:crypto";

import {
  MAX_STAKE,
  type Command,
} from "@orbit/shared";

import { createTestClient } from "./client";

type TestClient =
  Awaited<ReturnType<typeof createTestClient>>;

describe("Fastify + Socket.IO + Prisma", () => {
  let client: TestClient;

  beforeEach(async () => {
    client = await createTestClient();
  });

  afterEach(() => {
    client?.close();
  });

  it("повтор одного requestId не создаёт вторую ставку", async () => {
    const before = client.snapshot.player;

    const command: Command = {
      type: "DICE_ROLL",

      requestId: randomUUID(),

      nonce: before.seed.nonce,

      amount: 1000,

      direction: "OVER",

      threshold: 7,
    };

    const [first, second] = await Promise.all([
      client.command(command),
      client.command(command),
    ]);

    expect(first.ok).toBe(true);

    expect(second.ok).toBe(true);

    if (!first.ok || !second.ok) {
      throw new Error("Команда отклонена");
    }

    expect(first.data.betId).toBe(
      second.data.betId,
    );

    expect(
      Number(first.data.replayed) +
      Number(second.data.replayed),
    ).toBe(1);

    const after = await client.me();

    expect(
      after.player.seed.nonce,
    ).toBe(before.seed.nonce + 1);

    const bets = after.player.history.filter(
      (bet) => bet.id === first.data.betId,
    );

    expect(bets).toHaveLength(1);

    const bet = bets[0];

    expect(after.player.balance).toBe(
      before.balance - bet.stake + bet.payout,
    );
  });

  it("не принимает изменение payload с тем же requestId", async () => {
    const requestId = randomUUID();

    const nonce =
      client.snapshot.player.seed.nonce;

    const first = await client.command({
      type: "DICE_ROLL",
      requestId,
      nonce,
      amount: 1000,
      direction: "OVER",
      threshold: 7,
    });

    expect(first.ok).toBe(true);

    const second = await client.command({
      type: "DICE_ROLL",
      requestId,
      nonce,
      amount: 2000,
      direction: "OVER",
      threshold: 7,
    });

    expect(second.ok).toBe(false);
  });

  it("устаревший nonce не создаёт второй раунд", async () => {
    const nonce =
      client.snapshot.player.seed.nonce;

    const first = await client.command({
      type: "DICE_ROLL",
      requestId: randomUUID(),
      nonce,
      amount: 1000,
      direction: "UNDER",
      threshold: 7,
    });

    expect(first.ok).toBe(true);

    const second = await client.command({
      type: "DICE_ROLL",
      requestId: randomUUID(),
      nonce,
      amount: 1000,
      direction: "UNDER",
      threshold: 7,
    });

    expect(second.ok).toBe(false);
  });

  it("отрицательная ставка не изменяет состояние", async () => {
    const before = client.snapshot.player;

    const response = await client.command({
      type: "DICE_ROLL",

      requestId: randomUUID(),

      nonce: before.seed.nonce,

      amount: -1000,

      direction: "OVER",

      threshold: 7,
    });

    expect(response.ok).toBe(false);

    const after = await client.me();

    expect(after.player.balance).toBe(
      before.balance,
    );

    expect(after.player.seed.nonce).toBe(
      before.seed.nonce,
    );
  });

  it("слишком большая ставка отклоняется", async () => {
    const response = await client.command({
      type: "WHEEL_SPIN",

      requestId: randomUUID(),

      nonce: client.snapshot.player.seed.nonce,

      amount: MAX_STAKE + 1,

      risk: "HIGH",

      size: 32,
    });

    expect(response.ok).toBe(false);
  });

  it("Mines сохраняется в серверном состоянии", async () => {
    const before = client.snapshot.player;

    const result = await client.command({
      type: "MINES_START",

      requestId: randomUUID(),

      nonce: before.seed.nonce,

      amount: 1000,

      mines: 3,
    });

    expect(result.ok).toBe(true);

    const active = await client.me();

    expect(active.player.mines).not.toBeNull();

    expect(active.player.balance).toBe(
      before.balance - 1000,
    );

    expect(
      active.player.mines?.opened,
    ).toEqual([]);
  });

  it("нулевой Collect возвращает ставку один раз", async () => {
    const before = client.snapshot.player;

    await client.command({
      type: "MINES_START",

      requestId: randomUUID(),

      nonce: before.seed.nonce,

      amount: 1000,

      mines: 5,
    });

    const active = await client.me();

    const roundId =
      active.player.mines?.roundId;

    if (!roundId) {
      throw new Error("Нет активной карты");
    }

    const commands: Command[] = [
      {
        type: "MINES_COLLECT",

        requestId: randomUUID(),

        roundId,
      },

      {
        type: "MINES_COLLECT",

        requestId: randomUUID(),

        roundId,
      },
    ];

    const replies = await Promise.all(
      commands.map((command) =>
        client.command(command),
      ),
    );

    expect(
      replies.filter((reply) => reply.ok),
    ).toHaveLength(1);

    const after = await client.me();

    expect(after.player.mines).toBeNull();

    expect(after.player.balance).toBe(
      before.balance,
    );
  });

  it("Plinko списывает стоимость всей партии", async () => {
    const before = client.snapshot.player;

    const result = await client.command({
      type: "PLINKO_DROP",

      requestId: randomUUID(),

      nonce: before.seed.nonce,

      amount: 1000,

      count: 32,

      rows: 16,

      risk: "HIGH",
    });

    expect(result.ok).toBe(true);

    if (!result.ok) {
      throw new Error(result.message);
    }

    const after = await client.me();

    const bet = after.player.history.find(
      (item) => item.id === result.data.betId,
    );

    if (!bet || bet.result?.game !== "PLINKO") {
      throw new Error("Нет результата Plinko");
    }

    expect(bet.stake).toBe(32000);

    expect(bet.result.balls).toHaveLength(32);

    const payout = bet.result.balls.reduce(
      (sum, ball) => sum + ball.payout,
      0,
    );

    expect(bet.payout).toBe(payout);

    expect(after.player.balance).toBe(
      before.balance - 32000 + payout,
    );
  });

  it("Crash не принимает дважды одну позицию", async () => {
    const deadline = Date.now() + 60000;

    let snapshot = await client.me();

    while (
      snapshot.crash.phase !== "WAITING" ||
      snapshot.crash.startsAt -
        snapshot.serverTime < 1000
    ) {
      if (Date.now() > deadline) {
        throw new Error(
          "Не найдено окно ставок Crash",
        );
      }

      await new Promise((resolve) =>
        setTimeout(resolve, 250),
      );

      snapshot = await client.me();
    }

    const roundId = snapshot.crash.roundId;

    const results = await Promise.all([
      client.command({
        type: "CRASH_BET",

        roundId,

        requestId: randomUUID(),

        slot: 0,

        amount: 1000,

        autoCashoutX100: 0,
      }),

      client.command({
        type: "CRASH_BET",

        roundId,

        requestId: randomUUID(),

        slot: 0,

        amount: 1000,

        autoCashoutX100: 0,
      }),
    ]);

    expect(
      results.filter((result) => result.ok),
    ).toHaveLength(1);
  }, 70000);
});
