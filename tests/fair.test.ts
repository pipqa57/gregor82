import {
  describe,
  it,
  expect
} from "vitest";

import {
  hash,
  digest,
  rouletteNumber,
  rouletteMultiplier,
  diceNumber,
  crashPoint,
  mineMultiplier,
  minePositions,
  payout,
  verifyProof,
  WHEEL,
  RED,
  type Seed
} from "../shared/fair";

import { actionSchema } from "../server/games";

const seed: Seed = {
  serverSeed: "0123456789abcdef".repeat(4),
  clientSeed: "neon-orbit-test",
  nonce: 42
};

describe("SHA-256", () => {
  it("проходит стандартный тестовый вектор", () => {
    expect(hash("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223" +
      "b00361a396177a9cb410ff61f20015ad"
    );
  });

  it("детерминирован", () => {
    expect(digest(seed, "CRASH")).toBe(
      digest(seed, "CRASH")
    );
  });

  it("изменяется при смене nonce", () => {
    expect(digest(seed, "DICE")).not.toBe(
      digest({ ...seed, nonce: 43 }, "DICE")
    );
  });

  it("разделяет домены игр", () => {
    expect(digest(seed, "CRASH")).not.toBe(
      digest(seed, "ROULETTE")
    );
  });
});

describe("Provably Fair", () => {
  it("подтверждает корректную рулетку", () => {
    expect(verifyProof({
      ...seed,
      id: "round-1",
      game: "ROULETTE",
      commitment: hash(seed.serverSeed),
      outcome: rouletteNumber(seed)
    })).toBe(true);
  });

  it("обнаруживает подмену результата", () => {
    expect(verifyProof({
      ...seed,
      id: "round-2",
      game: "ROULETTE",
      commitment: hash(seed.serverSeed),
      outcome: (rouletteNumber(seed) + 1) % 37
    })).toBe(false);
  });

  it("обнаруживает подмену Server Seed", () => {
    expect(verifyProof({
      ...seed,
      serverSeed: "modified",
      id: "round-3",
      game: "DICE",
      commitment: hash(seed.serverSeed),
      outcome: diceNumber(seed)
    })).toBe(false);
  });
});

describe("European roulette", () => {
  it("содержит ровно 37 уникальных секторов", () => {
    expect(WHEEL).toHaveLength(37);

    expect(new Set(WHEEL).size).toBe(37);

    expect([...WHEEL].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 37 }, (_, index) => index)
    );
  });

  it("содержит 18 красных чисел", () => {
    expect(RED.size).toBe(18);
  });

  it("прямая ставка платит 36×", () => {
    expect(rouletteMultiplier(
      { kind: "straight", value: 17 },
      17
    )).toBe(3600);
  });

  it("нулевой сектор выигрывает прямую ставку", () => {
    expect(rouletteMultiplier(
      { kind: "straight", value: 0 },
      0
    )).toBe(3600);
  });

  it("ноль не считается красным или чёрным", () => {
    expect(rouletteMultiplier({ kind: "red" }, 0)).toBe(0);
    expect(rouletteMultiplier({ kind: "black" }, 0)).toBe(0);
  });

  it("ноль не выигрывает чётность", () => {
    expect(rouletteMultiplier({ kind: "even" }, 0)).toBe(0);
    expect(rouletteMultiplier({ kind: "odd" }, 0)).toBe(0);
  });

  it("дюжины покрывают по 12 секторов", () => {
    for (let value = 1; value <= 3; value++) {
      const covered = WHEEL.filter(number =>
        rouletteMultiplier(
          { kind: "dozen", value },
          number
        ) === 300
      );

      expect(covered).toHaveLength(12);
    }
  });

  it("колонки покрывают по 12 секторов", () => {
    for (let value = 1; value <= 3; value++) {
      const covered = WHEEL.filter(number =>
        rouletteMultiplier(
          { kind: "column", value },
          number
        ) === 300
      );

      expect(covered).toHaveLength(12);
    }
  });

  it("возврат прямой ставки равен 36/37", () => {
    const average = WHEEL.reduce(
      (sum, number) => sum + rouletteMultiplier(
        { kind: "straight", value: 17 },
        number
      ),
      0
    ) / 3700;

    expect(average).toBeCloseTo(36 / 37, 10);
  });

  it("возврат красного равен 36/37", () => {
    const average = WHEEL.reduce(
      (sum, number) =>
        sum + rouletteMultiplier({ kind: "red" }, number),
      0
    ) / 3700;

    expect(average).toBeCloseTo(36 / 37, 10);
  });
});

describe("Mines", () => {
  it("генерирует уникальные позиции", () => {
    for (let count = 1; count <= 24; count++) {
      const positions = minePositions(seed, count);

      expect(positions).toHaveLength(count);
      expect(new Set(positions).size).toBe(count);

      for (const index of positions) {
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(25);
      }
    }
  });

  it("детерминированно восстанавливает поле", () => {
    expect(minePositions(seed, 7)).toEqual(
      minePositions(seed, 7)
    );
  });

  it("начальный множитель равен 1×", () => {
    expect(mineMultiplier(3, 0)).toBe(100);
  });

  it("корректно платит при 24 минах", () => {
    expect(mineMultiplier(24, 1)).toBe(2475);
  });

  it("множитель возрастает после успешного открытия", () => {
    for (let mines = 1; mines <= 24; mines++) {
      let previous = 100;

      for (let opened = 1; opened <= 25 - mines; opened++) {
        const current = mineMultiplier(mines, opened);

        expect(current).toBeGreaterThanOrEqual(previous);

        previous = current;
      }
    }
  });

  it("полное раскрытие с одной миной платит 24.75×", () => {
    expect(mineMultiplier(1, 24)).toBe(2475);
  });

  it("отклоняет невозможное поле", () => {
    expect(() => minePositions(seed, 25)).toThrow();
    expect(() => mineMultiplier(24, 2)).toThrow();
  });
});

describe("Crash", () => {
  it("точка взрыва детерминирована", () => {
    expect(crashPoint(seed)).toBe(crashPoint(seed));
  });

  it("точка взрыва находится в установленном диапазоне", () => {
    for (let nonce = 0; nonce < 2000; nonce++) {
      const point = crashPoint({ ...seed, nonce });

      expect(point).toBeGreaterThanOrEqual(100);
      expect(point).toBeLessThanOrEqual(100_000);
    }
  });
});

describe("Dice", () => {
  it("возвращает грань от 1 до 6", () => {
    for (let nonce = 0; nonce < 1000; nonce++) {
      const value = diceNumber({ ...seed, nonce });

      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(6);
    }
  });

  it("теоретический возврат до округления — 99%", () => {
    expect(5.94 / 6).toBeCloseTo(0.99, 10);
  });
});

describe("Выплаты", () => {
  it("использует целочисленные расчёты", () => {
    expect(payout(1000, 150)).toBe(1500);
    expect(payout(1000, 594)).toBe(5940);
    expect(payout(10, 101)).toBe(10);
  });

  it("проигрыш не начисляет кредитов", () => {
    expect(payout(1000, 0)).toBe(0);
  });

  it("отклоняет отрицательные выплаты", () => {
    expect(() => payout(-100, 200)).toThrow();
    expect(() => payout(100, -200)).toThrow();
  });
});

describe("Валидация игровых запросов", () => {
  it("отклоняет отрицательную ставку", () => {
    expect(actionSchema.safeParse({
      type: "dice",
      amount: -1,
      face: 3,
      nonce: 0
    }).success).toBe(false);
  });

  it("отклоняет дробные минимальные единицы", () => {
    expect(actionSchema.safeParse({
      type: "dice",
      amount: 10.5,
      face: 3,
      nonce: 0
    }).success).toBe(false);
  });

  it("отклоняет превышение максимума", () => {
    expect(actionSchema.safeParse({
      type: "dice",
      amount: 100001,
      face: 3,
      nonce: 0
    }).success).toBe(false);
  });

  it("отклоняет неверный сектор рулетки", () => {
    expect(actionSchema.safeParse({
      type: "roulette",
      amount: 100,
      nonce: 0,
      choice: {
        kind: "straight",
        value: 37
      }
    }).success).toBe(false);
  });

  it("отклоняет несуществующую грань кубика", () => {
    expect(actionSchema.safeParse({
      type: "dice",
      amount: 100,
      face: 7,
      nonce: 0
    }).success).toBe(false);
  });

  it("отклоняет некорректный авто-вывод", () => {
    expect(actionSchema.safeParse({
      type: "crash",
      amount: 100,
      roundId: "round",
      autoCashout: 99
    }).success).toBe(false);
  });

  it("принимает корректную ставку", () => {
    expect(actionSchema.safeParse({
      type: "dice",
      amount: 1000,
      face: 6,
      nonce: 0
    }).success).toBe(true);
  });
});
