import {
  HOUSE_RETURN_BPS,
  MULTIPLIER_SCALE
} from "../constants";

import {
  FairRandom
} from "../fair";

import {
  combinations
} from "./plinko";

import type {
  MinesResult,
  SeedInput
} from "../contracts";

export const MINE_CELLS = 25;

export function generateMinefield(
  seed: SeedInput,
  mines: number
): number[] {
  if (
    !Number.isInteger(mines) ||
    mines < 1 ||
    mines > 24
  ) {
    throw new Error("INVALID_MINE_COUNT");
  }

  const random = new FairRandom(
    seed,
    "MINES"
  );

  const cells = Array.from(
    { length: MINE_CELLS },
    (_, index) => index
  );

  return random.shuffle(cells)
    .slice(0, mines)
    .sort((a, b) => a - b);
}

export function mineMultiplier(
  mines: number,
  opened: number
): number {
  if (
    !Number.isInteger(mines) ||
    !Number.isInteger(opened) ||
    mines < 1 ||
    mines > 24 ||
    opened < 0 ||
    opened > MINE_CELLS - mines
  ) {
    throw new Error("INVALID_MINE_STATE");
  }

  if (opened === 0) {
    return MULTIPLIER_SCALE;
  }

  const numerator =
    combinations(MINE_CELLS, opened) *
    BigInt(HOUSE_RETURN_BPS);

  const denominator =
    combinations(
      MINE_CELLS - mines,
      opened
    );

  return Number(
    numerator / denominator
  );
}

export function mineSurvivalProbability(
  mines: number,
  opened: number
): number {
  mineMultiplier(mines, opened);

  return Number(
    combinations(MINE_CELLS - mines, opened)
  ) / Number(
    combinations(MINE_CELLS, opened)
  );
}

export function startMinefield(
  seed: SeedInput,
  mines: number
): MinesResult {
  return {
    game: "MINES",

    mines,

    positions: generateMinefield(
      seed,
      mines
    ),

    opened: [],

    explodedCell: null
  };
}

export function revealMineCell(
  field: MinesResult,
  cell: number
): MinesResult {
  if (
    !Number.isInteger(cell) ||
    cell < 0 ||
    cell >= MINE_CELLS
  ) {
    throw new Error("INVALID_CELL");
  }

  if (field.explodedCell !== null) {
    throw new Error("ROUND_FINISHED");
  }

  if (field.opened.includes(cell)) {
    throw new Error("CELL_ALREADY_OPENED");
  }

  if (field.positions.includes(cell)) {
    return {
      ...field,
      explodedCell: cell
    };
  }

  return {
    ...field,
    opened: [
      ...field.opened,
      cell
    ]
  };
}
