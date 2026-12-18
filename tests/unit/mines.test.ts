import {
  describe,
  expect,
  it,
} from "vitest";

import {
  combinations,
  generateMinefield,
  mineMultiplier,
} from "@orbit/shared";

describe("Mines", () => {
  it("генерирует уникальные позиции", () => {
    for (let mines = 1; mines <= 24; mines++) {
      for (let nonce = 0; nonce < 30; nonce++) {
        const positions = generateMinefield(
          {
            serverSeed: "ac".repeat(32),

            clientSeed: "minefield-test",

            nonce,
          },
          mines,
        );

        expect(positions).toHaveLength(mines);

        expect(
          new Set(positions).size,
        ).toBe(mines);

        for (const cell of positions) {
          expect(cell).toBeGreaterThanOrEqual(0);

          expect(cell).toBeLessThan(25);
        }
      }
    }
  });

  it("проверяет все допустимые множители", () => {
    for (let mines = 1; mines <= 24; mines++) {
      const safe = 25 - mines;

      expect(
        mineMultiplier(mines, 0),
      ).toBe(10000);

      let previous = 10000;

      for (let opened = 1; opened <= safe; opened++) {
        const expected =
          9900n *
          combinations(25, opened) /
          combinations(safe, opened);

        const actual = mineMultiplier(
          mines,
          opened,
        );

        expect(actual).toBe(Number(expected));

        expect(actual).toBeGreaterThan(previous);

        previous = actual;
      }
    }
  });

  it("24 мины оставляют единственную безопасную ячейку", () => {
    expect(
      mineMultiplier(24, 1),
    ).toBe(247500);
  });

  it("пустое открытие возвращает ставку", () => {
    for (let mines = 1; mines <= 24; mines++) {
      expect(
        mineMultiplier(mines, 0),
      ).toBe(10000);
    }
  });
});
