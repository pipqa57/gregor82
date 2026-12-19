export const GAMES = [
  "CRASH",
  "ROULETTE",
  "PLINKO",
  "MINES",
  "WHEEL",
  "DICE",
  "SLOTS",
] as const;

export type Game = typeof GAMES[number];

export const RISKS = [
  "LOW",
  "MEDIUM",
  "HIGH"
] as const;

export type Risk = typeof RISKS[number];

export const PLINKO_ROWS = [
  8,
  12,
  16
] as const;

export type PlinkoRows = typeof PLINKO_ROWS[number];

export const WHEEL_SIZES = [
  24,
  32
] as const;

export type WheelSize = typeof WHEEL_SIZES[number];

export const CREDIT_SCALE = 100;

export const MULTIPLIER_SCALE = 10_000;

export const INITIAL_BALANCE = 1_000_000;

export const MIN_STAKE = 10;

export const MAX_STAKE = 100_000;

export const MAX_PLINKO_BATCH = 32;

export const MAX_ROULETTE_POSITIONS = 120;

export const MAX_CRASH_X100 = 100_000;

export const CRASH_TICK_MS = 50;

export const CRASH_GROWTH = 0.085;

export const FAIR_VERSION = "orbit-hmac-v1";

export const HOUSE_RETURN_BPS = 9900;

export function formatCredits(
  value: number
): string {
  return (value / CREDIT_SCALE).toLocaleString(
    "ru-RU",
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }
  );
}

export function formatMultiplier(
  value: number
): string {
  return (
    value / MULTIPLIER_SCALE
  ).toFixed(2) + "×";
}

export function calculatePayout(
  stake: number,
  multiplier: number
): number {
  if (
    !Number.isSafeInteger(stake) ||
    !Number.isSafeInteger(multiplier) ||
    stake < 0 ||
    multiplier < 0
  ) {
    throw new Error("INVALID_PAYOUT");
  }

  const result =
    BigInt(stake) *
    BigInt(multiplier) /
    BigInt(MULTIPLIER_SCALE);

  if (result > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("PAYOUT_OVERFLOW");
  }

  return Number(result);
}


export const SLOT_REELS = 5;
export const SLOT_ROWS = 3;
export const SLOT_LINE_COUNT = 10;
export const SLOT_STRIP_LENGTH = 16;
export const SLOT_STAKE_STEP = 10;

export const SLOT_RTP = 1_011_871 / 1_048_576;
