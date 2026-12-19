import {
  describe,
  expect,
  it,
} from "vitest";

import {
  SLOT_PAYLINES,
  SLOT_PAYTABLE,
  SLOT_RTP,
  SLOT_STRIPS,
  SLOT_SYMBOLS,
  evaluateSlotLine,
  evaluateSlotMatrix,
  playSlots,
  resolveSlotStops,
  scatterFactor,
  slotColumn,
  slotMatrix,
  validSlotStake,
  slotsSpinSchema,
  type SlotMatrix,
  type SlotSymbol,
} from "@orbit/shared";

const seed = {
  serverSeed: "a5".repeat(32),
  clientSeed: "neon-fortune-test",
  nonce: 314,
};

describe("Neon Fortune: структура", () => {
  it("содержит пять барабанов", () => {
    expect(SLOT_STRIPS).toHaveLength(5);
  });

  it("содержит десять уникальных линий", () => {
    expect(SLOT_PAYLINES).toHaveLength(10);

    const unique = new Set(
      SLOT_PAYLINES.map(
        (line) => line.join(","),
      ),
    );

    expect(unique.size).toBe(10);
  });

  it("каждая линия содержит пять допустимых рядов", () => {
    for (const line of SLOT_PAYLINES) {
      expect(line).toHaveLength(5);

      for (const row of line) {
        expect(row).toBeGreaterThanOrEqual(0);
        expect(row).toBeLessThanOrEqual(2);
      }
    }
  });

  it("веса символов совпадают на всех барабанах", () => {
    const expected: Record<SlotSymbol, number> = {
      CHERRY: 3,
      LEMON: 3,
      PLUM: 2,
      BELL: 2,
      BAR: 2,
      DIAMOND: 1,
      SEVEN: 1,
      WILD: 1,
      SCATTER: 1,
    };

    for (const strip of SLOT_STRIPS) {
      expect(strip).toHaveLength(16);

      for (const symbol of SLOT_SYMBOLS) {
        const count = strip.filter(
          (value) => value === symbol,
        ).length;

        expect(count).toBe(expected[symbol]);
      }
    }
  });

  it("лента корректно замыкается", () => {
    expect(slotColumn(0, 0)).toEqual([
      SLOT_STRIPS[0][15],
      SLOT_STRIPS[0][0],
      SLOT_STRIPS[0][1],
    ]);

    expect(slotColumn(0, 15)).toEqual([
      SLOT_STRIPS[0][14],
      SLOT_STRIPS[0][15],
      SLOT_STRIPS[0][0],
    ]);
  });
});

describe("Neon Fortune: WILD", () => {
  it("заменяет обычный символ", () => {
    const result = evaluateSlotLine([
      "SEVEN",
      "WILD",
      "SEVEN",
      "SEVEN",
      "SEVEN",
    ]);

    expect(result).toEqual({
      symbol: "SEVEN",
      count: 5,
      factor: 2000,
    });
  });

  it("не заменяет SCATTER", () => {
    expect(
      evaluateSlotLine([
        "SEVEN",
        "WILD",
        "SCATTER",
        "SEVEN",
        "SEVEN",
      ]),
    ).toBeNull();
  });

  it("пять WILD оплачиваются как пять 777", () => {
    expect(
      evaluateSlotLine([
        "WILD",
        "WILD",
        "WILD",
        "WILD",
        "WILD",
      ]),
    ).toEqual({
      symbol: "SEVEN",
      count: 5,
      factor: 2000,
    });
  });

  it("приоритет имеет наиболее длинная цепочка", () => {
    expect(
      evaluateSlotLine([
        "WILD",
        "WILD",
        "WILD",
        "CHERRY",
        "LEMON",
      ]),
    ).toEqual({
      symbol: "CHERRY",
      count: 4,
      factor: 8,
    });
  });

  it("три WILD перед SCATTER получают лучшую выплату", () => {
    expect(
      evaluateSlotLine([
        "WILD",
        "WILD",
        "WILD",
        "SCATTER",
        "CHERRY",
      ]),
    ).toEqual({
      symbol: "SEVEN",
      count: 3,
      factor: 100,
    });
  });

  it("выигрыш начинается с первого барабана", () => {
    expect(
      evaluateSlotLine([
        "LEMON",
        "SEVEN",
        "SEVEN",
        "SEVEN",
        "SEVEN",
      ]),
    ).toBeNull();
  });
});

describe("Neon Fortune: SCATTER", () => {
  it.each([
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 3],
    [4, 10],
    [5, 50],
  ])(
    "%i символов дают бонус %i×",
    (count, factor) => {
      expect(scatterFactor(count)).toBe(factor);
    },
  );

  it("учитывает SCATTER вне выигрышных линий", () => {
    const matrix: SlotMatrix = [
      ["SCATTER", "CHERRY", "PLUM"],
      ["LEMON", "WILD", "BELL"],
      ["SEVEN", "SCATTER", "LEMON"],
      ["BAR", "BELL", "DIAMOND"],
      ["LEMON", "PLUM", "SCATTER"],
    ];

    const result = evaluateSlotMatrix(
      matrix,
      1000,
    );

    expect(result.scatter.count).toBe(3);

    expect(result.scatter.payout).toBe(3000);

    expect(result.payout).toBe(
      result.linePayout + 3000,
    );
  });
});

describe("Neon Fortune: ставки", () => {
  it.each([
    -1000,
    -1,
    0,
    1,
    9,
    11,
    99,
    100001,
    Number.NaN,
    Number.POSITIVE_INFINITY,
  ])(
    "отклоняет сумму %s",
    (amount) => {
      expect(validSlotStake(amount)).toBe(false);
    },
  );

  it.each([
    10,
    100,
    1000,
    10000,
    100000,
  ])(
    "принимает сумму %i",
    (amount) => {
      expect(validSlotStake(amount)).toBe(true);
    },
  );

  it("отклоняет клиентскую подмену выплаты", () => {
    const parsed = slotsSpinSchema.safeParse({
      type: "SLOTS_SPIN",
      requestId: "118c5df9-010e-4377-8bd7-dce78874c731",
      nonce: 5,
      amount: 1000,
      payout: 99999999,
    });

    expect(parsed.success).toBe(false);
  });
});

describe("Neon Fortune: Provably Fair", () => {
  it("воспроизводит результат из одинаковых seeds", () => {
    expect(playSlots(seed, 1000)).toEqual(
      playSlots(seed, 1000),
    );
  });

  it("сумма ставки не меняет остановки", () => {
    const small = playSlots(seed, 100);

    const large = playSlots(seed, 10000);

    expect(small.stops).toEqual(large.stops);

    expect(small.matrix).toEqual(large.matrix);

    expect(large.payout).toBe(
      small.payout * 100,
    );
  });

  it("матрица соответствует индексам барабанов", () => {
    for (let nonce = 0; nonce < 1000; nonce++) {
      const result = playSlots(
        { ...seed, nonce },
        1000,
      );

      expect(result.matrix).toEqual(
        slotMatrix(result.stops),
      );

      for (const stop of result.stops) {
        expect(stop).toBeGreaterThanOrEqual(0);
        expect(stop).toBeLessThan(16);
      }
    }
  });

  it("денежная арифметика не теряет единицы", () => {
    for (let nonce = 0; nonce < 2000; nonce++) {
      const result = playSlots(
        { ...seed, nonce },
        10,
      );

      expect(
        Number.isSafeInteger(result.payout),
      ).toBe(true);

      expect(result.payout).toBe(
        result.lines.reduce(
          (sum, line) => sum + line.payout,
          0,
        ) + result.scatter.payout,
      );
    }
  });
});

describe("Neon Fortune: точный RTP", () => {
  it("полный перебор всех остановок соответствует модели", () => {
    let totalPayout = 0;

    let totalStake = 0;

    let combinations = 0;

    const amount = 10;

    for (let a = 0; a < 16; a++) {
      for (let b = 0; b < 16; b++) {
        for (let c = 0; c < 16; c++) {
          for (let d = 0; d < 16; d++) {
            for (let e = 0; e < 16; e++) {
              const result = resolveSlotStops(
                [a, b, c, d, e],
                amount,
              );

              totalPayout += result.payout;
              totalStake += amount;

              combinations++;
            }
          }
        }
      }
    }

    expect(combinations).toBe(1_048_576);

    expect(totalStake).toBe(10_485_760);

    expect(totalPayout).toBe(10_118_710);

    expect(totalPayout / totalStake).toBeCloseTo(
      SLOT_RTP,
      12,
    );
  }, 180_000);
});
