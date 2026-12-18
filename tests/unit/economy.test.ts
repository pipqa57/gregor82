import {
  describe,
  expect,
  it,
} from "vitest";

import {
  calculatePayout,
  commandSchema,
  MAX_STAKE,
  MIN_STAKE,
  MULTIPLIER_SCALE,
} from "@orbit/shared";

describe("DEMO economy", () => {
  it("1× возвращает исходную ставку", () => {
    expect(
      calculatePayout(
        12345,
        MULTIPLIER_SCALE,
      ),
    ).toBe(12345);
  });

  it("0× возвращает ноль", () => {
    expect(
      calculatePayout(1000, 0),
    ).toBe(0);
  });

  it("использует округление вниз", () => {
    expect(
      calculatePayout(11, 15555),
    ).toBe(17);
  });

  it("совпадает с независимым BigInt расчётом", () => {
    const stakes = [
      MIN_STAKE,
      101,
      1999,
      10000,
      MAX_STAKE,
    ];

    const multipliers = [
      0,
      1,
      9900,
      10000,
      12345,
      500000,
      10000000,
    ];

    for (const stake of stakes) {
      for (const multiplier of multipliers) {
        const expected = Number(
          BigInt(stake) *
            BigInt(multiplier) /
            10000n,
        );

        expect(
          calculatePayout(stake, multiplier),
        ).toBe(expected);
      }
    }
  });

  it("отклоняет отрицательные и дробные ставки", () => {
    for (const amount of [-100, -1, 0, 0.5, 10.5]) {
      const result = commandSchema.safeParse({
        type: "DICE_ROLL",

        requestId:
          "54b4bfd2-9c90-4576-808a-a3eac6f240fb",

        nonce: 0,

        amount,
        threshold: 7,
        direction: "OVER",
      });

      expect(result.success).toBe(false);
    }
  });

  it("отклоняет ставку выше максимума", () => {
    const result = commandSchema.safeParse({
      type: "DICE_ROLL",

      requestId:
        "54b4bfd2-9c90-4576-808a-a3eac6f240fb",

      nonce: 0,

      amount: MAX_STAKE + 1,

      threshold: 7,

      direction: "UNDER",
    });

    expect(result.success).toBe(false);
  });

  it("принимает границу минимальной ставки", () => {
    const result = commandSchema.safeParse({
      type: "DICE_ROLL",

      requestId:
        "54b4bfd2-9c90-4576-808a-a3eac6f240fb",

      nonce: 0,

      amount: MIN_STAKE,

      threshold: 7,

      direction: "OVER",
    });

    expect(result.success).toBe(true);
  });
});
