import type {
  RouletteChoice
} from "./contracts";

import {
  rouletteMultiplier,
  payout
} from "./fair";

import {
  MIN_BET,
  MAX_BET
} from "./contracts";

export interface RoulettePosition {
  choice: RouletteChoice;
  amount: number;
}

export interface RouletteSettlement {
  number: number;
  totalStake: number;
  totalPayout: number;
  effectiveMultiplier: number;

  positions: {
    choice: RouletteChoice;
    amount: number;
    multiplier: number;
    payout: number;
  }[];
}

export function choiceKey(
  choice: RouletteChoice
): string {
  return `${choice.kind}:${choice.value ?? ""}`;
}

export function validatePositions(
  positions: RoulettePosition[]
): number {
  if (!Array.isArray(positions)) {
    throw new Error("Ожидается массив ставок");
  }

  if (!positions.length || positions.length > 47) {
    throw new Error("Недопустимое количество позиций");
  }

  const keys = new Set<string>();

  let total = 0;

  for (const position of positions) {
    if (
      !Number.isSafeInteger(position.amount) ||
      position.amount < MIN_BET
    ) {
      throw new Error("Некорректная сумма позиции");
    }

    const key = choiceKey(position.choice);

    if (keys.has(key)) {
      throw new Error("Обнаружена повторяющаяся позиция");
    }

    keys.add(key);

    total += position.amount;

    if (total > MAX_BET) {
      throw new Error(
        "Общая сумма превышает лимит вращения"
      );
    }
  }

  return total;
}

export function settleRoulette(
  positions: RoulettePosition[],
  number: number
): RouletteSettlement {
  if (
    !Number.isInteger(number) ||
    number < 0 ||
    number > 36
  ) {
    throw new Error("Неверный результат рулетки");
  }

  const totalStake = validatePositions(positions);

  const details = positions.map(position => {
    const multiplier = rouletteMultiplier(
      position.choice,
      number
    );

    return {
      ...position,
      multiplier,
      payout: payout(position.amount, multiplier)
    };
  });

  const totalPayout = details.reduce(
    (sum, position) => sum + position.payout,
    0
  );

  return {
    number,
    totalStake,
    totalPayout,

    effectiveMultiplier: Math.floor(
      totalPayout * 100 / totalStake
    ),

    positions: details
  };
}

export function addChip(
  positions: RoulettePosition[],
  choice: RouletteChoice,
  amount: number
): RoulettePosition[] {
  const key = choiceKey(choice);

  const exists = positions.some(
    position => choiceKey(position.choice) === key
  );

  const updated = exists
    ? positions.map(position =>
        choiceKey(position.choice) === key
          ? {
              ...position,
              amount: position.amount + amount
            }
          : position
      )
    : [...positions, { choice, amount }];

  validatePositions(updated);

  return updated;
}
