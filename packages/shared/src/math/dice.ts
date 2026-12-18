import {
  HOUSE_RETURN_BPS
} from "../constants";

import {
  FairRandom
} from "../fair";

import type {
  DiceResult,
  SeedInput
} from "../contracts";

export type DiceDirection =
  | "OVER"
  | "UNDER";

export function diceWins(
  sum: number,
  direction: DiceDirection,
  threshold: number
): boolean {
  return direction === "OVER"
    ? sum > threshold
    : sum < threshold;
}

export function diceWinningOutcomes(
  direction: DiceDirection,
  threshold: number
): number {
  if (
    !Number.isInteger(threshold) ||
    threshold < 2 ||
    threshold > 12
  ) {
    throw new Error("INVALID_DICE_THRESHOLD");
  }

  let wins = 0;

  for (let a = 1; a <= 6; a++) {
    for (let b = 1; b <= 6; b++) {
      if (
        diceWins(a + b, direction, threshold)
      ) {
        wins++;
      }
    }
  }

  if (wins === 0 || wins === 36) {
    throw new Error("IMPOSSIBLE_DICE_BET");
  }

  return wins;
}

export function diceMultiplier(
  direction: DiceDirection,
  threshold: number
): number {
  const wins = diceWinningOutcomes(
    direction,
    threshold
  );

  return Math.floor(
    HOUSE_RETURN_BPS * 36 / wins
  );
}

export function playDice(
  seed: SeedInput,
  direction: DiceDirection,
  threshold: number
): DiceResult {
  const random = new FairRandom(
    seed,
    "DICE"
  );

  const a = random.integer(6) + 1;
  const b = random.integer(6) + 1;

  const sum = a + b;

  const winningOutcomes = diceWinningOutcomes(
    direction,
    threshold
  );

  const won = diceWins(
    sum,
    direction,
    threshold
  );

  return {
    game: "DICE",

    dice: [a, b],

    sum,

    direction,

    threshold,

    winningOutcomes,

    multiplier: won
      ? diceMultiplier(direction, threshold)
      : 0
  };
}
