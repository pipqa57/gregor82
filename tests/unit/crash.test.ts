import {
  describe,
  expect,
  it,
} from "vitest";

import {
  crashMultiplier,
  crashPayout,
  crashPoint,
  autoCashoutReached,
  MAX_CRASH_X100,
} from "@orbit/shared";

describe("Crash engine", () => {
  it("начинается с 1.00×", () => {
    expect(crashMultiplier(0)).toBe(100);
  });

  it("коэффициент монотонно растёт", () => {
    let previous = 100;

    for (
      let elapsed = 0;
      elapsed < 120000;
      elapsed += 50
    ) {
      const current = crashMultiplier(elapsed);

      expect(current).toBeGreaterThanOrEqual(
        previous,
      );

      expect(current).toBeLessThanOrEqual(
        MAX_CRASH_X100,
      );

      previous = current;
    }
  });

  it("автовывод не срабатывает при равенстве точке падения", () => {
    expect(
      autoCashoutReached(200, 200, 200),
    ).toBe(false);
  });

  it("автовывод до падения разрешён", () => {
    expect(
      autoCashoutReached(199, 200, 200),
    ).toBe(true);
  });

  it("не выводит до достижения цели", () => {
    expect(
      autoCashoutReached(220, 219, 350),
    ).toBe(false);
  });

  it("1.75× корректно рассчитывает выплату", () => {
    expect(
      crashPayout(1000, 175),
    ).toBe(1750);
  });

  it("каждый результат находится в допустимых пределах", () => {
    for (let nonce = 0; nonce < 1000; nonce++) {
      const result = crashPoint({
        serverSeed: "ef".repeat(32),

        clientSeed: "ORBIT-GLOBAL-CRASH-V1",

        nonce,
      });

      expect(result).toBeGreaterThanOrEqual(100);

      expect(result).toBeLessThanOrEqual(
        MAX_CRASH_X100,
      );

      expect(Number.isInteger(result)).toBe(true);
    }
  });
});
