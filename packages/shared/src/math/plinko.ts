import {
  HOUSE_RETURN_BPS,
  MAX_PLINKO_BATCH,
  MAX_STAKE,
  MIN_STAKE,
  calculatePayout,
  type Risk,
  type PlinkoRows
} from "../constants";

import {
  FairRandom
} from "../fair";

import type {
  SeedInput,
  PlinkoResult,
  PlinkoBall
} from "../contracts";

export function combinations(
  n: number,
  k: number
): bigint {
  if (
    !Number.isInteger(n) ||
    !Number.isInteger(k) ||
    n < 0 ||
    k < 0 ||
    k > n
  ) {
    return 0n;
  }

  let result = 1n;

  const limit = Math.min(k, n - k);

  for (let i = 1; i <= limit; i++) {
    result =
      result *
      BigInt(n - limit + i) /
      BigInt(i);
  }

  return result;
}

export function plinkoProbability(
  rows: PlinkoRows,
  bucket: number
): number {
  return (
    Number(combinations(rows, bucket)) /
    2 ** rows
  );
}

function riskWeight(
  distance: number,
  risk: Risk
): bigint {
  const d = BigInt(distance);

  switch (risk) {
    case "LOW":
      return 100n + 14n * d ** 2n;

    case "MEDIUM":
      return 100n + 5n * d ** 4n;

    case "HIGH":
      return 100n + 2n * d ** 6n;
  }
}

export function plinkoTable(
  rows: PlinkoRows,
  risk: Risk
): number[] {
  const center = rows / 2;

  const weights = Array.from(
    { length: rows + 1 },
    (_, bucket) => riskWeight(
      Math.abs(bucket - center),
      risk
    )
  );

  let denominator = 0n;

  for (let bucket = 0; bucket <= rows; bucket++) {
    denominator +=
      combinations(rows, bucket) *
      weights[bucket];
  }

  const outcomes = 1n << BigInt(rows);

  return weights.map(weight => {
    const numerator =
      weight *
      outcomes *
      BigInt(HOUSE_RETURN_BPS);

    return Number(
      numerator / denominator
    );
  });
}

export function plinkoExpectedReturn(
  rows: PlinkoRows,
  risk: Risk
): number {
  const table = plinkoTable(rows, risk);

  return table.reduce(
    (sum, multiplier, bucket) =>
      sum +
      multiplier *
      plinkoProbability(rows, bucket) /
      10_000,
    0
  );
}

export function playPlinko(
  seed: SeedInput,

  options: {
    rows: PlinkoRows;
    risk: Risk;
    amount: number;
    count: number;
  }
): PlinkoResult {
  const {
    rows,
    risk,
    amount,
    count
  } = options;

  if (
    !Number.isSafeInteger(amount) ||
    amount < MIN_STAKE ||
    amount > MAX_STAKE ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > MAX_PLINKO_BATCH
  ) {
    throw new Error("INVALID_PLINKO_OPTIONS");
  }

  const rng = new FairRandom(
    seed,
    "PLINKO"
  );

  const table = plinkoTable(rows, risk);

  const balls: PlinkoBall[] = [];

  for (let index = 0; index < count; index++) {
    const path: Array<0 | 1> = [];

    let bucket = 0;

    for (let row = 0; row < rows; row++) {
      const direction = rng.bit();

      path.push(direction);

      bucket += direction;
    }

    const multiplier = table[bucket];

    balls.push({
      index,

      path,

      bucket,

      multiplier,

      payout: calculatePayout(
        amount,
        multiplier
      )
    });
  }

  return {
    game: "PLINKO",

    rows,

    risk,

    table,

    balls
  };
}
