import {
  describe,
  expect,
  it,
} from "vitest";

import {
  EUROPEAN_WHEEL,
  RED_NUMBERS,
  rouletteCoverage,
  rouletteMultiplier,
  validSplit,
  type RouletteChoice,
} from "@orbit/shared";

describe("European Roulette", () => {
  it("содержит ровно 37 уникальных чисел", () => {
    expect(EUROPEAN_WHEEL).toHaveLength(37);

    expect(
      new Set(EUROPEAN_WHEEL).size,
    ).toBe(37);

    expect(
      [...EUROPEAN_WHEEL].sort((a, b) => a - b),
    ).toEqual(
      Array.from({ length: 37 }, (_, i) => i),
    );
  });

  it("содержит 18 красных чисел", () => {
    expect(RED_NUMBERS.size).toBe(18);

    expect(RED_NUMBERS.has(0)).toBe(false);
  });

  it("не допускает переход split через границу строки", () => {
    expect(validSplit(3, 4)).toBe(false);

    expect(validSplit(6, 7)).toBe(false);

    expect(validSplit(1, 2)).toBe(true);

    expect(validSplit(1, 4)).toBe(true);

    expect(validSplit(0, 1)).toBe(true);
  });

  const choices: RouletteChoice[] = [
    {
      kind: "STRAIGHT",
      number: 17,
    },
    {
      kind: "SPLIT",
      a: 17,
      b: 20,
    },
    {
      kind: "RED",
    },
    {
      kind: "BLACK",
    },
    {
      kind: "EVEN",
    },
    {
      kind: "ODD",
    },
    {
      kind: "LOW",
    },
    {
      kind: "HIGH",
    },
    {
      kind: "DOZEN",
      group: 2,
    },
    {
      kind: "COLUMN",
      group: 3,
    },
  ];

  for (const choice of choices) {
    it(`RTP 36/37 для ${choice.kind}`, () => {
      const coverage = rouletteCoverage(choice);

      expect(
        new Set(coverage).size,
      ).toBe(coverage.length);

      let total = 0;

      for (let number = 0; number <= 36; number++) {
        total += rouletteMultiplier(
          choice,
          number,
        );
      }

      expect(
        total / 37 / 10000,
      ).toBeCloseTo(36 / 37, 10);
    });
  }

  it("ноль не выигрывает на внешних ставках", () => {
    const external: RouletteChoice[] = [
      { kind: "RED" },
      { kind: "BLACK" },
      { kind: "ODD" },
      { kind: "EVEN" },
      { kind: "LOW" },
      { kind: "HIGH" },
    ];

    for (const choice of external) {
      expect(
        rouletteMultiplier(choice, 0),
      ).toBe(0);
    }
  });
});
