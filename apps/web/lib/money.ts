import {
  CREDIT_SCALE,
  MAX_STAKE,
  MIN_STAKE,
} from "@orbit/shared";

export function parseCredits(
  input: string,
): number | null {
  const normalized = input
    .trim()
    .replace(",", ".");

  if (!/^\d{1,12}(?:\.\d{0,2})?$/.test(normalized)) {
    return null;
  }

  const [whole, fractional = ""] =
    normalized.split(".");

  const value =
    Number(whole) * CREDIT_SCALE +
    Number(fractional.padEnd(2, "0"));

  return Number.isSafeInteger(value)
    ? value
    : null;
}

export function inputCredits(value: number): string {
  return (value / CREDIT_SCALE).toFixed(2);
}

export function constrainStake(
  amount: number,
  balance: number,
  maximum = MAX_STAKE,
): number {
  const limit = Math.min(
    balance,
    maximum,
    MAX_STAKE,
  );

  if (limit < MIN_STAKE) {
    return 0;
  }

  return Math.max(
    MIN_STAKE,
    Math.min(Math.floor(amount), limit),
  );
}

export function validStake(
  amount: number,
  balance: number,
  maximum = MAX_STAKE,
): boolean {
  return (
    Number.isSafeInteger(amount) &&
    amount >= MIN_STAKE &&
    amount <= maximum &&
    amount <= MAX_STAKE &&
    amount <= balance
  );
}
