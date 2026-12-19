import {
  playSlots,
  validSlotStake,
} from "@orbit/shared";

import type {
  SeedInput,
  SlotsSpinCommand,
  SlotsResult,
} from "@orbit/shared";

export interface SlotSettlement {
  game: "SLOTS";

  stake: number;
  payout: number;
  multiplier: number;

  status: "WON" | "LOST";

  input: {
    amount: number;
  };

  result: SlotsResult;
}

export function settleSlots(
  seed: SeedInput,
  command: SlotsSpinCommand,
): SlotSettlement {
  if (!validSlotStake(command.amount)) {
    throw new RangeError(
      "Ставка должна быть кратна 0.10 DEMO",
    );
  }

  if (command.nonce !== seed.nonce) {
    throw new Error(
      "Nonce изменился. Обновите состояние игры.",
    );
  }

  const result = playSlots(seed, command.amount);

  if (
    !Number.isSafeInteger(result.payout) ||
    result.payout < 0
  ) {
    throw new Error(
      "Некорректная выплата Neon Fortune",
    );
  }

  return {
    game: "SLOTS",

    stake: command.amount,
    payout: result.payout,
    multiplier: result.multiplier,

    status: result.payout > 0 ? "WON" : "LOST",

    input: {
      amount: command.amount,
    },

    result,
  };
}
