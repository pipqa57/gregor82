import {
  MAX_ROULETTE_POSITIONS,
  MAX_STAKE,
  MIN_STAKE,
  calculatePayout
} from "../constants";

import {
  FairRandom
} from "../fair";

import type {
  SeedInput,
  RouletteResult
} from "../contracts";

import type {
  RouletteChoice,
  RoulettePosition
} from "../schemas";

export const EUROPEAN_WHEEL = [
  0, 32, 15, 19, 4, 21, 2, 25,
  17, 34, 6, 27, 13, 36, 11,
  30, 8, 23, 10, 5, 24, 16,
  33, 1, 20, 14, 31, 9, 22,
  18, 29, 7, 28, 12, 35, 3, 26
] as const;

export const RED_NUMBERS = new Set([
  1, 3, 5, 7, 9,
  12, 14, 16, 18, 19,
  21, 23, 25, 27, 30,
  32, 34, 36
]);

export function validSplit(
  a: number,
  b: number
): boolean {
  if (
    !Number.isInteger(a) ||
    !Number.isInteger(b) ||
    a === b ||
    a < 0 ||
    b < 0 ||
    a > 36 ||
    b > 36
  ) {
    return false;
  }

  const low = Math.min(a, b);
  const high = Math.max(a, b);

  if (low === 0) {
    return high >= 1 && high <= 3;
  }

  if (high - low === 3) {
    return true;
  }

  return (
    high - low === 1 &&
    Math.floor((low - 1) / 3) ===
    Math.floor((high - 1) / 3)
  );
}

export function rouletteKey(
  choice: RouletteChoice
): string {
  switch (choice.kind) {
    case "STRAIGHT":
      return `STRAIGHT:${choice.number}`;

    case "SPLIT":
      return [
        "SPLIT",
        Math.min(choice.a, choice.b),
        Math.max(choice.a, choice.b)
      ].join(":");

    case "COLUMN":
    case "DOZEN":
      return `${choice.kind}:${choice.group}`;

    default:
      return choice.kind;
  }
}

export function rouletteCoverage(
  choice: RouletteChoice
): number[] {
  if (choice.kind === "STRAIGHT") {
    return [choice.number];
  }

  if (choice.kind === "SPLIT") {
    if (!validSplit(choice.a, choice.b)) {
      throw new Error("INVALID_SPLIT");
    }

    return [
      Math.min(choice.a, choice.b),
      Math.max(choice.a, choice.b)
    ];
  }

  const numbers = Array.from(
    { length: 36 },
    (_, index) => index + 1
  );

  switch (choice.kind) {
    case "RED":
      return numbers.filter(
        number => RED_NUMBERS.has(number)
      );

    case "BLACK":
      return numbers.filter(
        number => !RED_NUMBERS.has(number)
      );

    case "EVEN":
      return numbers.filter(
        number => number % 2 === 0
      );

    case "ODD":
      return numbers.filter(
        number => number % 2 === 1
      );

    case "LOW":
      return numbers.filter(
        number => number <= 18
      );

    case "HIGH":
      return numbers.filter(
        number => number >= 19
      );

    case "DOZEN":
      return numbers.filter(
        number =>
          Math.ceil(number / 12) === choice.group
      );

    case "COLUMN":
      return numbers.filter(
        number =>
          ((number - 1) % 3) + 1 === choice.group
      );
  }
}

export function rouletteMultiplier(
  choice: RouletteChoice,
  number: number
): number {
  if (
    !Number.isInteger(number) ||
    number < 0 ||
    number > 36
  ) {
    throw new Error("INVALID_ROULETTE_NUMBER");
  }

  const coverage = rouletteCoverage(choice);

  if (!coverage.includes(number)) {
    return 0;
  }

  switch (choice.kind) {
    case "STRAIGHT":
      return 360_000;

    case "SPLIT":
      return 180_000;

    case "DOZEN":
    case "COLUMN":
      return 30_000;

    default:
      return 20_000;
  }
}

export function validateRoulettePositions(
  positions: RoulettePosition[]
): number {
  if (
    positions.length === 0 ||
    positions.length > MAX_ROULETTE_POSITIONS
  ) {
    throw new Error("INVALID_POSITIONS");
  }

  const visited = new Set<string>();

  let total = 0;

  for (const position of positions) {
    if (
      !Number.isSafeInteger(position.amount) ||
      position.amount < MIN_STAKE
    ) {
      throw new Error("INVALID_STAKE");
    }

    const key = rouletteKey(position.choice);

    if (visited.has(key)) {
      throw new Error("DUPLICATE_POSITION");
    }

    rouletteCoverage(position.choice);

    visited.add(key);

    total += position.amount;

    if (total > MAX_STAKE) {
      throw new Error("STAKE_LIMIT");
    }
  }

  return total;
}

export function playRoulette(
  seed: SeedInput,
  positions: RoulettePosition[]
): RouletteResult {
  validateRoulettePositions(positions);

  const rng = new FairRandom(
    seed,
    "ROULETTE"
  );

  const number = rng.integer(37);

  return {
    game: "ROULETTE",

    number,

    positions: positions.map(position => {
      const multiplier = rouletteMultiplier(
        position.choice,
        number
      );

      return {
        ...position,

        multiplier,

        payout: calculatePayout(
          position.amount,
          multiplier
        )
      };
    })
  };
}
