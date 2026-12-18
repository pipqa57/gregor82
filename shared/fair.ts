import { sha256 } from "@noble/hashes/sha256";
import {
  bytesToHex,
  utf8ToBytes
} from "@noble/hashes/utils";

import type {
  FairProof,
  Game,
  RouletteChoice
} from "./contracts";

export interface Seed {
  serverSeed: string;
  clientSeed: string;
  nonce: number;
}

export const WHEEL = [
  0, 32, 15, 19, 4, 21, 2, 25,
  17, 34, 6, 27, 13, 36, 11,
  30, 8, 23, 10, 5, 24, 16,
  33, 1, 20, 14, 31, 9, 22,
  18, 29, 7, 28, 12, 35, 3, 26
] as const;

export const RED = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18,
  19, 21, 23, 25, 27, 30, 32, 34, 36
]);

export function hash(text: string): string {
  return bytesToHex(sha256(utf8ToBytes(text)));
}

export function digest(
  seed: Seed,
  game: Game,
  counter = 0
): string {
  return hash(
    JSON.stringify([
      seed.serverSeed,
      seed.clientSeed,
      seed.nonce,
      game,
      counter
    ])
  );
}

function randomStream(seed: Seed, game: Game) {
  let counter = 0;

  return (size: number): number => {
    if (!Number.isInteger(size) || size <= 0 || size > 2 ** 32) {
      throw new Error("Недопустимый диапазон RNG");
    }

    const limit = Math.floor(2 ** 32 / size) * size;

    while (true) {
      const hex = digest(seed, game, counter++);
      const value = Number.parseInt(hex.slice(0, 8), 16);

      if (value < limit) {
        return value % size;
      }
    }
  };
}

export function rouletteNumber(seed: Seed): number {
  return randomStream(seed, "ROULETTE")(37);
}

export function diceNumber(seed: Seed): number {
  return randomStream(seed, "DICE")(6) + 1;
}

export function crashPoint(seed: Seed): number {
  const hex = digest(seed, "CRASH").slice(0, 13);
  const n = BigInt(`0x${hex}`);
  const scale = 1n << 52n;

  const result = Number(
    (99n * scale) / (scale - n)
  );

  return Math.max(100, Math.min(100_000, result));
}

export function minePositions(
  seed: Seed,
  mines: number
): number[] {
  if (!Number.isInteger(mines) || mines < 1 || mines > 24) {
    throw new Error("Количество мин должно быть от 1 до 24");
  }

  const random = randomStream(seed, "MINES");
  const values = Array.from({ length: 25 }, (_, i) => i);

  for (let i = 24; i > 0; i--) {
    const j = random(i + 1);
    [values[i], values[j]] = [values[j], values[i]];
  }

  return values.slice(0, mines).sort((a, b) => a - b);
}

export function mineMultiplier(
  mines: number,
  opened: number
): number {
  if (
    !Number.isInteger(mines) ||
    !Number.isInteger(opened) ||
    mines < 1 ||
    mines > 24 ||
    opened < 0 ||
    opened > 25 - mines
  ) {
    throw new Error("Некорректное состояние Mines");
  }

  if (opened === 0) return 100;

  let numerator = 99n;
  let denominator = 1n;

  for (let i = 0; i < opened; i++) {
    numerator *= BigInt(25 - i);
    denominator *= BigInt(25 - mines - i);
  }

  return Number(numerator / denominator);
}

export function rouletteMultiplier(
  choice: RouletteChoice,
  result: number
): number {
  if (!Number.isInteger(result) || result < 0 || result > 36) {
    throw new Error("Некорректный сектор");
  }

  if (choice.kind === "straight") {
    return choice.value === result ? 3600 : 0;
  }

  if (result === 0) return 0;

  switch (choice.kind) {
    case "red":
      return RED.has(result) ? 200 : 0;

    case "black":
      return RED.has(result) ? 0 : 200;

    case "even":
      return result % 2 === 0 ? 200 : 0;

    case "odd":
      return result % 2 === 1 ? 200 : 0;

    case "dozen":
      return Math.ceil(result / 12) === choice.value
        ? 300
        : 0;

    case "column":
      return ((result - 1) % 3) + 1 === choice.value
        ? 300
        : 0;

    default:
      return 0;
  }
}

export function payout(
  amount: number,
  multiplier: number
): number {
  if (
    !Number.isSafeInteger(amount) ||
    !Number.isSafeInteger(multiplier) ||
    amount < 0 ||
    multiplier < 0
  ) {
    throw new Error("Некорректные параметры выплаты");
  }

  const value = BigInt(amount) * BigInt(multiplier) / 100n;

  if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Превышен лимит расчёта");
  }

  return Number(value);
}

export function verifyProof(proof: FairProof): boolean {
  if (hash(proof.serverSeed) !== proof.commitment) {
    return false;
  }

  switch (proof.game) {
    case "CRASH":
      return crashPoint(proof) === proof.outcome;

    case "ROULETTE":
      return rouletteNumber(proof) === proof.outcome;

    case "DICE":
      return diceNumber(proof) === proof.outcome;

    case "MINES": {
      if (!proof.mineCount || !proof.mines) {
        return false;
      }

      return JSON.stringify(
        minePositions(proof, proof.mineCount)
      ) === JSON.stringify(proof.mines);
    }
  }
}
