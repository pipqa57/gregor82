import {
  describe,
  expect,
  it,
} from "vitest";

import {
  SLOT_PAYTABLE,
  SLOT_PAY_SYMBOLS,
  SLOT_SCATTER_PAYTABLE,
  SLOT_RTP,
  SLOT_STRIPS,
  type SlotPaySymbol,
} from "@orbit/shared";

const OUTCOMES = 16 ** 5;

function symbolWeight(
  symbol: SlotPaySymbol,
): number {
  return SLOT_STRIPS[0].filter(
    (current) => current === symbol,
  ).length;
}

function symbolContribution(
  symbol: SlotPaySymbol,
): number {
  const weight = symbolWeight(symbol);

  const matches = weight + 1;

  const three =
    (matches ** 3 - 1) *
    (16 - matches) *
    16;

  const four =
    (matches ** 4 - 1) *
    (16 - matches);

  const five =
    matches ** 5 - 1;

  const [pay3, pay4, pay5] =
    SLOT_PAYTABLE[symbol];

  return (
    three * pay3 +
    four * pay4 +
    five * pay5
  );
}

function pureWildContribution(): number {
  const [three, four, five] =
    SLOT_PAYTABLE.SEVEN;

  return (
    16 * three +
    four +
    five
  );
}

function scatterContribution(): number {
  const visible = 3;

  const hidden = 13;

  const three =
    10 * visible ** 3 * hidden ** 2;

  const four =
    5 * visible ** 4 * hidden;

  const five =
    visible ** 5;

  return (
    three * SLOT_SCATTER_PAYTABLE[3] +
    four * SLOT_SCATTER_PAYTABLE[4] +
    five * SLOT_SCATTER_PAYTABLE[5]
  );
}

describe("Neon Fortune — analytical RTP", () => {
  it("проверяет вклад каждой группы символов", () => {
    expect(
      symbolContribution("CHERRY") +
      symbolContribution("LEMON"),
    ).toBe(185_787);

    expect(
      symbolContribution("PLUM") +
      symbolContribution("BELL") +
      symbolContribution("BAR"),
    ).toBe(258_612);

    expect(
      symbolContribution("DIAMOND") +
      symbolContribution("SEVEN"),
    ).toBe(361_782);
  });

  it("проверяет полностью дикие цепочки", () => {
    expect(
      pureWildContribution(),
    ).toBe(4_000);
  });

  it("проверяет SCATTER независимо от линий", () => {
    expect(
      scatterContribution(),
    ).toBe(201_690);
  });

  it("подтверждает числитель RTP", () => {
    const lineContribution =
      SLOT_PAY_SYMBOLS.reduce(
        (sum, symbol) =>
          sum + symbolContribution(symbol),
        0,
      ) + pureWildContribution();

    expect(lineContribution).toBe(810_181);

    const total =
      lineContribution +
      scatterContribution();

    expect(total).toBe(1_011_871);

    expect(total / OUTCOMES).toBe(SLOT_RTP);
  });

  it("отображает корректное округление RTP", () => {
    expect(
      (SLOT_RTP * 100).toFixed(1),
    ).toBe("96.5");
  });

  it("сохраняет допустимый диапазон RTP", () => {
    expect(SLOT_RTP).toBeGreaterThan(0.9649);

    expect(SLOT_RTP).toBeLessThan(0.9651);
  });
});
