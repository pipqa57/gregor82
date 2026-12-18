import {
  MULTIPLIER_SCALE,
  type Risk,
  type WheelSize
} from "../constants";

import {
  FairRandom
} from "../fair";

import type {
  SeedInput,
  WheelResult
} from "../contracts";

export interface WheelSector {
  index: number;

  multiplier: number;

  tickets: number;

  startTicket: number;

  endTicket: number;

  startAngle: number;

  endAngle: number;

  centerAngle: number;
}

const TICKETS = 10_000;

const DISTRIBUTION: Record<
  Risk,
  readonly [number, number, number, number]
> = {
  LOW: [990, 8600, 400, 10],

  MEDIUM: [3860, 4300, 1800, 40],

  HIGH: [7230, 1400, 1250, 120]
};

const MULTIPLIERS = [
  0,
  1,
  2,
  50
] as const;

function sectorCounts(
  size: WheelSize,
  risk: Risk
): number[] {
  const distribution = DISTRIBUTION[risk];

  const counts = [1, 1, 1, 1];

  for (let i = 4; i < size; i++) {
    let best = 0;
    let value = -Infinity;

    for (let group = 0; group < 3; group++) {
      const score =
        distribution[group] /
        counts[group];

      if (score > value) {
        value = score;
        best = group;
      }
    }

    counts[best]++;
  }

  return counts;
}

export function wheelSectors(
  size: WheelSize,
  risk: Risk
): WheelSector[] {
  const counts = sectorCounts(size, risk);

  const distribution = DISTRIBUTION[risk];

  const parts: Array<{
    multiplier: number;
    tickets: number;
    position: number;
  }> = [];

  for (let group = 0; group < 4; group++) {
    const total = distribution[group];

    const count = counts[group];

    const base = Math.floor(total / count);

    const extra = total % count;

    for (let i = 0; i < count; i++) {
      parts.push({
        multiplier:
          MULTIPLIERS[group] *
          MULTIPLIER_SCALE,

        tickets: base + (i < extra ? 1 : 0),

        position:
          (i + 0.5) / count +
          group * 0.001
      });
    }
  }

  parts.sort(
    (a, b) => a.position - b.position
  );

  let cursor = 0;

  return parts.map((part, index) => {
    const startTicket = cursor;

    cursor += part.tickets;

    const endTicket = cursor;

    const startAngle =
      startTicket / TICKETS * Math.PI * 2;

    const endAngle =
      endTicket / TICKETS * Math.PI * 2;

    return {
      index,

      multiplier: part.multiplier,

      tickets: part.tickets,

      startTicket,

      endTicket,

      startAngle,

      endAngle,

      centerAngle:
        (startAngle + endAngle) / 2
    };
  });
}

export function wheelExpectedReturn(
  size: WheelSize,
  risk: Risk
): number {
  const sectors = wheelSectors(size, risk);

  return sectors.reduce(
    (sum, sector) =>
      sum +
      sector.tickets *
      sector.multiplier /
      TICKETS /
      MULTIPLIER_SCALE,
    0
  );
}

export function playWheel(
  seed: SeedInput,
  size: WheelSize,
  risk: Risk
): WheelResult {
  const random = new FairRandom(
    seed,
    "WHEEL"
  );

  const ticket = random.integer(TICKETS);

  const sectors = wheelSectors(size, risk);

  const sector = sectors.find(item =>
    ticket >= item.startTicket &&
    ticket < item.endTicket
  );

  if (!sector) {
    throw new Error("INVALID_WHEEL_LAYOUT");
  }

  return {
    game: "WHEEL",

    size,

    risk,

    ticket,

    sector: sector.index,

    multiplier: sector.multiplier
  };
}
