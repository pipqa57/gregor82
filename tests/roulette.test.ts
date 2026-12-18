import {
  describe,
  it,
  expect
} from "vitest";

import {
  addChip,
  settleRoulette,
  validatePositions,

  type RoulettePosition
} from "../shared/roulette";

describe("Мультиставки рулетки", () => {
  it("суммирует фишки одной позиции", () => {
    const first = addChip(
      [],
      { kind: "red" },
      1000
    );

    const second = addChip(
      first,
      { kind: "red" },
      2500
    );

    expect(second).toEqual([
      {
        choice: { kind: "red" },
        amount: 3500
      }
    ]);
  });

  it("корректно считает пересекающиеся зоны", () => {
    const positions: RoulettePosition[] = [
      {
        choice: {
          kind: "straight",
          value: 1
        },
        amount: 1000
      },

      {
        choice: { kind: "red" },
        amount: 2500
      },

      {
        choice: {
          kind: "dozen",
          value: 1
        },
        amount: 1000
      },

      {
        choice: {
          kind: "column",
          value: 1
        },
        amount: 500
      },

      {
        choice: { kind: "odd" },
        amount: 2000
      }
    ];

    const result = settleRoulette(positions, 1);

    expect(result.totalStake).toBe(7000);

    expect(result.totalPayout).toBe(
      36000 +
      5000 +
      3000 +
      1500 +
      4000
    );
  });

  it("ноль не выигрывает внешние ставки", () => {
    const result = settleRoulette(
      [
        {
          choice: { kind: "black" },
          amount: 1000
        },

        {
          choice: { kind: "even" },
          amount: 1000
        },

        {
          choice: {
            kind: "straight",
            value: 0
          },
          amount: 1000
        }
      ],
      0
    );

    expect(result.totalPayout).toBe(36000);
  });

  it("отклоняет повторяющиеся позиции", () => {
    expect(() => validatePositions([
      {
        choice: { kind: "red" },
        amount: 1000
      },
      {
        choice: { kind: "red" },
        amount: 5000
      }
    ])).toThrow();
  });

  it("отклоняет превышение общего лимита", () => {
    expect(() => validatePositions([
      {
        choice: { kind: "red" },
        amount: 100000
      },
      {
        choice: { kind: "black" },
        amount: 10
      }
    ])).toThrow();
  });

  it("не принимает пустой стол", () => {
    expect(() => validatePositions([])).toThrow();
  });
});
