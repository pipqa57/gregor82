import {
  CRASH_GROWTH,
  MAX_CRASH_X100
} from "../constants";

import {
  FairRandom
} from "../fair";

import type {
  SeedInput
} from "../contracts";

export function crashPoint(
  seed: SeedInput
): number {
  const rng = new FairRandom(
    seed,
    "CRASH"
  );

  const random = rng.uint52();

  const scale = 1n << 52n;

  const numerator = 99n * scale;

  const denominator = scale - random;

  const point =
    Number(numerator / denominator) + 1;

  return Math.max(
    100,
    Math.min(MAX_CRASH_X100, point)
  );
}

export function crashMultiplier(
  elapsedMs: number
): number {
  if (
    !Number.isFinite(elapsedMs) ||
    elapsedMs < 0
  ) {
    return 100;
  }

  const seconds = elapsedMs / 1000;

  return Math.min(
    MAX_CRASH_X100,
    Math.floor(
      100 * Math.exp(CRASH_GROWTH * seconds)
    )
  );
}

export function crashDurationMs(
  pointX100: number
): number {
  if (
    !Number.isInteger(pointX100) ||
    pointX100 < 100 ||
    pointX100 > MAX_CRASH_X100
  ) {
    throw new Error("INVALID_CRASH_POINT");
  }

  return Math.ceil(
    Math.log(pointX100 / 100) /
    CRASH_GROWTH *
    1000
  );
}

export function crashPayout(
  stake: number,
  multiplierX100: number
): number {
  if (
    !Number.isSafeInteger(stake) ||
    stake < 0 ||
    !Number.isSafeInteger(multiplierX100) ||
    multiplierX100 < 100 ||
    multiplierX100 > MAX_CRASH_X100
  ) {
    throw new Error("INVALID_CRASH_PAYOUT");
  }

  return Number(
    BigInt(stake) *
    BigInt(multiplierX100) /
    100n
  );
}

export function autoCashoutReached(
  targetX100: number,
  currentX100: number,
  pointX100: number
): boolean {
  return (
    targetX100 >= 101 &&
    targetX100 <= currentX100 &&
    targetX100 < pointX100
  );
}
