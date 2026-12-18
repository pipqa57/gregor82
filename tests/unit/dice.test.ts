import {
  describe,
  expect,
  it,
} from "vitest";

import {
  diceMultiplier,
  diceWinningOutcomes,
  diceWins,
} from "@orbit/shared";

describe("Dice probability", () => {
  for (const direction of [
    "OVER",
    "UNDER",
  ] as const) {
    for (
      let threshold = 2;
      threshold <= 12;
      threshold++
    ) {
      it(`${direction} ${threshold}`, () => {
        let wins = 0;

        for (let a = 1; a <= 6; a++) {
          for (let b = 1; b <= 6; b++) {
            const sum = a + b;

            const expected =
              direction === "OVER"
                ? sum > threshold
                : sum < threshold;

            expect(
              diceWins(
                sum,
                direction,
                threshold,
              ),
            ).toBe(expected);

            if (expected) wins++;
          }
        }

        expect(
          diceWinningOutcomes(
            direction,
            threshold,
          ),
        ).toBe(wins);

        if (wins > 0) {
          const expected = Math.floor(
            9900 * 36 / wins,
          );

          expect(
            diceMultiplier(
              direction,
              threshold,
            ),
          ).toBe(expected);
        }
      });
    }
  }

  it("при равенстве порогу выигрыш отсутствует", () => {
    expect(diceWins(7, "OVER", 7)).toBe(false);

    expect(diceWins(7, "UNDER", 7)).toBe(false);
  });

  it("крайние варианты дают одну комбинацию", () => {
    expect(
      diceWinningOutcomes("OVER", 11),
    ).toBe(1);

    expect(
      diceWinningOutcomes("UNDER", 3),
    ).toBe(1);
  });
});
