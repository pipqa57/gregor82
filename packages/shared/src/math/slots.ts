import {
  MAX_STAKE,
  MIN_STAKE,
  MULTIPLIER_SCALE,
  SLOT_LINE_COUNT,
  SLOT_REELS,
  SLOT_ROWS,
  SLOT_STAKE_STEP,
  SLOT_STRIP_LENGTH,
} from "../constants";

import { FairRandom } from "../fair";
import type { SeedInput } from "../contracts";

export const SLOT_SYMBOLS = [
  "CHERRY",
  "LEMON",
  "PLUM",
  "BELL",
  "BAR",
  "DIAMOND",
  "SEVEN",
  "WILD",
  "SCATTER",
] as const;

export type SlotSymbol = (typeof SLOT_SYMBOLS)[number];

export type SlotPaySymbol = Exclude<
  SlotSymbol,
  "WILD" | "SCATTER"
>;

export type SlotRow = 0 | 1 | 2;

export type SlotColumn = [
  SlotSymbol,
  SlotSymbol,
  SlotSymbol,
];

export type SlotMatrix = [
  SlotColumn,
  SlotColumn,
  SlotColumn,
  SlotColumn,
  SlotColumn,
];

export type SlotStops = [
  number,
  number,
  number,
  number,
  number,
];

export type SlotPayline = readonly [
  SlotRow,
  SlotRow,
  SlotRow,
  SlotRow,
  SlotRow,
];

export interface SlotCell {
  reel: number;
  row: SlotRow;
}

export interface SlotLineWin {
  line: number;
  symbol: SlotPaySymbol;
  count: 3 | 4 | 5;

  // Множитель ставки на линию, масштаб ×10000.
  multiplier: number;

  payout: number;
  cells: SlotCell[];
}

export interface SlotScatterWin {
  count: number;

  // Множитель общей ставки, масштаб ×10000.
  multiplier: number;

  payout: number;
  cells: SlotCell[];
}

export interface SlotsResult {
  game: "SLOTS";
  version: "neon-fortune-v1";

  stops: SlotStops;
  matrix: SlotMatrix;

  lines: SlotLineWin[];
  scatter: SlotScatterWin;

  lineStake: number;
  linePayout: number;
  payout: number;

  // Множитель общей ставки, масштаб ×10000.
  multiplier: number;
}

export const SLOT_PAY_SYMBOLS = [
  "CHERRY",
  "LEMON",
  "PLUM",
  "BELL",
  "BAR",
  "DIAMOND",
  "SEVEN",
] as const satisfies readonly SlotPaySymbol[];

export const SLOT_PAYTABLE = {
  CHERRY:  [3, 8, 20],
  LEMON:   [4, 10, 25],
  PLUM:    [6, 15, 40],
  BELL:    [8, 25, 70],
  BAR:     [10, 35, 100],
  DIAMOND: [20, 84, 322],
  SEVEN:   [100, 400, 2000],
} as const satisfies Record<
  SlotPaySymbol,
  readonly [number, number, number]
>;

export const SLOT_SCATTER_PAYTABLE = {
  3: 3,
  4: 10,
  5: 50,
} as const;

export const SLOT_PAYLINES = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],

  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],

  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],

  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],

  [0, 1, 1, 1, 0],
] as const satisfies readonly SlotPayline[];

export const SLOT_STRIPS = [
  [
    "CHERRY", "LEMON", "BELL", "PLUM",
    "CHERRY", "BAR", "SCATTER", "LEMON",
    "DIAMOND", "CHERRY", "WILD", "BELL",
    "PLUM", "SEVEN", "LEMON", "BAR",
  ],
  [
    "LEMON", "PLUM", "CHERRY", "BAR",
    "BELL", "LEMON", "WILD", "CHERRY",
    "SEVEN", "BAR", "PLUM", "LEMON",
    "SCATTER", "BELL", "CHERRY", "DIAMOND",
  ],
  [
    "BAR", "CHERRY", "LEMON", "SEVEN",
    "PLUM", "BELL", "CHERRY", "DIAMOND",
    "LEMON", "SCATTER", "BAR", "CHERRY",
    "WILD", "PLUM", "BELL", "LEMON",
  ],
  [
    "PLUM", "LEMON", "BAR", "CHERRY",
    "SCATTER", "BELL", "LEMON", "DIAMOND",
    "CHERRY", "PLUM", "SEVEN", "BAR",
    "BELL", "LEMON", "WILD", "CHERRY",
  ],
  [
    "BELL", "CHERRY", "PLUM", "LEMON",
    "BAR", "DIAMOND", "CHERRY", "WILD",
    "LEMON", "BELL", "SCATTER", "PLUM",
    "BAR", "SEVEN", "CHERRY", "LEMON",
  ],
] as const satisfies readonly (
  readonly SlotSymbol[]
)[];

export function slotModulo(value: number): number {
  return (
    (value % SLOT_STRIP_LENGTH) + SLOT_STRIP_LENGTH
  ) % SLOT_STRIP_LENGTH;
}

export function validSlotStake(amount: number): boolean {
  return (
    Number.isSafeInteger(amount) &&
    amount >= MIN_STAKE &&
    amount <= MAX_STAKE &&
    amount % SLOT_STAKE_STEP === 0
  );
}

export function slotColumn(
  reel: number,
  stop: number,
): SlotColumn {
  const strip = SLOT_STRIPS[reel];

  if (
    !strip ||
    !Number.isInteger(stop) ||
    stop < 0 ||
    stop >= SLOT_STRIP_LENGTH
  ) {
    throw new RangeError("Некорректная остановка барабана");
  }

  return [
    strip[slotModulo(stop - 1)]!,
    strip[stop]!,
    strip[slotModulo(stop + 1)]!,
  ];
}

export function slotMatrix(stops: SlotStops): SlotMatrix {
  return [
    slotColumn(0, stops[0]),
    slotColumn(1, stops[1]),
    slotColumn(2, stops[2]),
    slotColumn(3, stops[3]),
    slotColumn(4, stops[4]),
  ];
}

export function slotLineSymbols(
  matrix: SlotMatrix,
  line: SlotPayline,
): SlotSymbol[] {
  return line.map((row, reel) => matrix[reel]![row]);
}

export function evaluateSlotLine(
  symbols: readonly SlotSymbol[],
): {
  symbol: SlotPaySymbol;
  count: 3 | 4 | 5;
  factor: number;
} | null {
  if (symbols.length !== SLOT_REELS) {
    throw new RangeError("Линия должна содержать пять символов");
  }

  let best: {
    symbol: SlotPaySymbol;
    count: 3 | 4 | 5;
    factor: number;
  } | null = null;

  for (const symbol of SLOT_PAY_SYMBOLS) {
    let count = 0;

    for (const current of symbols) {
      if (current !== symbol && current !== "WILD") {
        break;
      }

      count++;
    }

    if (count < 3) {
      continue;
    }

    const matched = count as 3 | 4 | 5;

    const factor = SLOT_PAYTABLE[symbol][matched - 3]!;

    if (best === null || factor > best.factor) {
      best = {
        symbol,
        count: matched,
        factor,
      };
    }
  }

  return best;
}

export function scatterFactor(count: number): number {
  if (count === 3) return SLOT_SCATTER_PAYTABLE[3];
  if (count === 4) return SLOT_SCATTER_PAYTABLE[4];
  if (count === 5) return SLOT_SCATTER_PAYTABLE[5];

  return 0;
}

export function evaluateSlotMatrix(
  matrix: SlotMatrix,
  amount: number,
): Pick<
  SlotsResult,
  | "lines"
  | "scatter"
  | "lineStake"
  | "linePayout"
  | "payout"
  | "multiplier"
> {
  if (!validSlotStake(amount)) {
    throw new RangeError("Недопустимая ставка Neon Fortune");
  }

  const lineStake = amount / SLOT_LINE_COUNT;

  const lines: SlotLineWin[] = [];

  let linePayout = 0;

  for (
    let lineIndex = 0;
    lineIndex < SLOT_PAYLINES.length;
    lineIndex++
  ) {
    const line = SLOT_PAYLINES[lineIndex]!;

    const symbols = slotLineSymbols(matrix, line);

    const match = evaluateSlotLine(symbols);

    if (!match) {
      continue;
    }

    const payout = lineStake * match.factor;

    linePayout += payout;

    const cells: SlotCell[] = [];

    for (let reel = 0; reel < match.count; reel++) {
      cells.push({
        reel,
        row: line[reel]!,
      });
    }

    lines.push({
      line: lineIndex,
      symbol: match.symbol,
      count: match.count,
      multiplier: match.factor * MULTIPLIER_SCALE,
      payout,
      cells,
    });
  }

  const scatterCells: SlotCell[] = [];

  for (let reel = 0; reel < SLOT_REELS; reel++) {
    for (let row = 0; row < SLOT_ROWS; row++) {
      if (matrix[reel]![row] === "SCATTER") {
        scatterCells.push({
          reel,
          row: row as SlotRow,
        });
      }
    }
  }

  const bonusFactor = scatterFactor(scatterCells.length);

  const scatter: SlotScatterWin = {
    count: scatterCells.length,
    cells: scatterCells,
    multiplier: bonusFactor * MULTIPLIER_SCALE,
    payout: amount * bonusFactor,
  };

  const payout = linePayout + scatter.payout;

  const multiplier = Number(
    (BigInt(payout) * BigInt(MULTIPLIER_SCALE)) /
      BigInt(amount),
  );

  return {
    lines,
    scatter,
    lineStake,
    linePayout,
    payout,
    multiplier,
  };
}

export function resolveSlotStops(
  stops: SlotStops,
  amount: number,
): SlotsResult {
  const matrix = slotMatrix(stops);

  return {
    game: "SLOTS",
    version: "neon-fortune-v1",
    stops: [...stops],
    matrix,
    ...evaluateSlotMatrix(matrix, amount),
  };
}

export function playSlots(
  seed: SeedInput,
  amount: number,
): SlotsResult {
  if (!validSlotStake(amount)) {
    throw new RangeError("Недопустимая ставка");
  }

  const random = new FairRandom(seed, "SLOTS");

  // Используется существующая реализация FairRandom.
  // integer(16) должен возвращать значения 0..15.
  const stops: SlotStops = [
    random.integer(SLOT_STRIP_LENGTH),
    random.integer(SLOT_STRIP_LENGTH),
    random.integer(SLOT_STRIP_LENGTH),
    random.integer(SLOT_STRIP_LENGTH),
    random.integer(SLOT_STRIP_LENGTH),
  ];

  return resolveSlotStops(stops, amount);
}

export const SLOT_SYMBOL_NAMES = {
  CHERRY: "Neon Cherry",
  LEMON: "Plasma Lemon",
  PLUM: "Cyber Plum",
  BELL: "Volt Bell",
  BAR: "Holo Bar",
  DIAMOND: "Diamond",
  SEVEN: "Cyber 777",
  WILD: "WILD",
  SCATTER: "SCATTER",
} as const satisfies Record<SlotSymbol, string>;

export function slotPayoutDescriptions(): string[] {
  return SLOT_PAY_SYMBOLS.map((symbol) => {
    const factors = SLOT_PAYTABLE[symbol];

    return (
      `${SLOT_SYMBOL_NAMES[symbol]}: ` +
      `${factors[0]}× / ` +
      `${factors[1]}× / ` +
      `${factors[2]}×`
    );
  });
}
