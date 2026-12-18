import {
  randomInt,
  randomUUID
} from "node:crypto";

import type {
  Command,
  CrashState,
  ChatItem,
  PlayerState
} from "@orbit/shared";

import {
  config
} from "./config";

import {
  createOrGetBot
} from "./sessions";

import {
  getPlayerState,

  addChatMessage
} from "./state";

import {
  serialized
} from "./queue";

interface BotHooks {
  crash: () => CrashState;

  command: (
    userId: string,
    command: Command
  ) => Promise<unknown>;

  chat: (
    message: ChatItem
  ) => void;
}

interface Bot {
  id: string;

  name: string;

  profile: number;

  nextActionAt: number;

  nextChatAt: number;
}

const names = [
  "Orbit",
  "Nova",
  "Vega",
  "Solar",
  "Echo",
  "Atlas",
  "Luna",
  "Pixel",
  "Cosmo",
  "Iris",
  "Astra",
  "Kepler"
];

const phrases = [
  "Красивые отражения на колесе.",
  "Нравится космическая тема.",
  "Проверяю демо-режим Plinko.",
  "Хорошо выглядит неоновая подсветка.",
  "Отличный звук механики колеса.",
  "Интересно наблюдать за траекторией.",
  "Сейчас тестирую режим Dice.",
  "Кристаллы выглядят здорово."
];

function pick<T>(
  values: readonly T[]
): T {
  return values[randomInt(values.length)];
}

export class BotDirector {
  private bots: Bot[] = [];

  private busy = false;

  private timer:
    ReturnType<typeof setInterval> |
    undefined;

  constructor(
    private readonly hooks: BotHooks
  ) {}

  async start() {
    if (
      !config.BOTS_ENABLED ||
      config.BOT_COUNT === 0
    ) {
      return;
    }

    for (
      let index = 0;
      index < config.BOT_COUNT;
      index++
    ) {
      const name =
        names[index % names.length] +
        "-" +
        String(index + 1).padStart(2, "0");

      const user = await createOrGetBot(name);

      this.bots.push({
        ...user,

        profile: index % 6,

        nextActionAt:
          Date.now() +
          randomInt(1000, 10000),

        nextChatAt:
          Date.now() +
          randomInt(30000, 180000)
      });
    }

    this.timer = setInterval(() => {
      if (this.busy) return;

      this.busy = true;

      void this.update()
        .catch(error => {
          console.error("Bot update:", error);
        })
        .finally(() => {
          this.busy = false;
        });
    }, 750);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);

      this.timer = undefined;
    }
  }

  private createCommand(
    bot: Bot,

    player: PlayerState
  ): Command | null {
    const requestId = randomUUID();

    const nonce = player.seed.nonce;

    if (player.mines) {
      const field = player.mines;

      if (
        field.opened.length >= 3 ||
        (
          field.opened.length > 0 &&
          randomInt(4) === 0
        )
      ) {
        return {
          type: "MINES_COLLECT",

          requestId,

          roundId: field.roundId
        };
      }

      const cells = Array.from(
        { length: 25 },
        (_, index) => index
      ).filter(
        cell => !field.opened.includes(cell)
      );

      return {
        type: "MINES_REVEAL",

        requestId,

        roundId: field.roundId,

        revision: field.revision,

        cell: pick(cells)
      };
    }

    if (player.balance < 5000) {
      return Date.now() >= player.faucetAvailableAt
        ? {
            type: "FAUCET",
            requestId
          }
        : null;
    }

    const amount = pick([
      100,
      200,
      500,
      1000
    ]);

    const profile = randomInt(5) === 0
      ? randomInt(6)
      : bot.profile;

    switch (profile) {
      case 0:
        return {
          type: "ROULETTE_SPIN",

          requestId,

          nonce,

          positions: [
            {
              choice: {
                kind: "STRAIGHT",

                number: randomInt(37)
              },

              amount
            }
          ]
        };

      case 1:
        return {
          type: "PLINKO_DROP",

          requestId,

          nonce,

          amount,

          count: randomInt(1, 4),

          rows: pick([8, 12, 16] as const),

          risk: pick([
            "LOW",
            "MEDIUM"
          ] as const)
        };

      case 2:
        return {
          type: "DICE_ROLL",

          requestId,

          nonce,

          amount,

          direction: pick([
            "OVER",
            "UNDER"
          ] as const),

          threshold: randomInt(4, 11)
        };

      case 3: {
        const crash = this.hooks.crash();

        if (crash.phase !== "WAITING") {
          return null;
        }

        if (player.crashBets.length) {
          return null;
        }

        return {
          type: "CRASH_BET",

          requestId,

          roundId: crash.roundId,

          slot: 0,

          amount,

          autoCashoutX100: randomInt(125, 350)
        };
      }

      case 4:
        return {
          type: "MINES_START",

          requestId,

          nonce,

          amount,

          mines: randomInt(2, 6)
        };

      default:
        return {
          type: "WHEEL_SPIN",

          requestId,

          nonce,

          amount,

          risk: pick([
            "LOW",
            "MEDIUM",
            "HIGH"
          ] as const),

          size: pick([24, 32] as const)
        };
    }
  }

  private async update() {
    const now = Date.now();

    const bot = this.bots.find(
      current =>
        current.nextActionAt <= now ||
        current.nextChatAt <= now
    );

    if (!bot) return;

    if (bot.nextChatAt <= now) {
      bot.nextChatAt =
        now + randomInt(90000, 300000);

      const message = await serialized(
        () => addChatMessage(
          bot.id,
          pick(phrases)
        )
      );

      this.hooks.chat(message);

      return;
    }

    bot.nextActionAt =
      now + randomInt(5000, 18000);

    const player = await serialized(
      () => getPlayerState(bot.id)
    );

    const command = this.createCommand(
      bot,
      player
    );

    if (!command) return;

    try {
      await this.hooks.command(
        bot.id,
        command
      );
    } catch (error) {
      if (
        error instanceof Error &&
        [
          "ROUND_CHANGED",
          "BETTING_CLOSED",
          "STALE_NONCE"
        ].includes(error.message)
      ) {
        return;
      }

      throw error;
    }
  }
}
