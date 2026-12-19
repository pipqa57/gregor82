import type {
  SlotsResult,
  SlotStops,
} from "@orbit/shared";

import {
  SLOT_ANGLE,
  TAU,
  stopAngle,
} from "./slotGeometry";

export interface SlotTiming {
  windup: number;
  firstStop: number;
  stagger: number;
  rebound: number;
  suspenseExtra: number;
  settle: number;
}

export const NORMAL_TIMING: SlotTiming = {
  windup: 140,
  firstStop: 1900,
  stagger: 250,
  rebound: 170,
  suspenseExtra: 900,
  settle: 140,
};

export const TURBO_TIMING: SlotTiming = {
  windup: 70,
  firstStop: 660,
  stagger: 105,
  rebound: 90,
  suspenseExtra: 350,
  settle: 100,
};

export interface SlotMotionPlan {
  timings: SlotTiming;

  from: SlotStops;
  to: SlotStops;

  stopTimes: SlotStops;

  suspenseAt: number | null;
  suspenseReel: number | null;

  duration: number;

  turbo: boolean;
}

export const INITIAL_SLOT_STOPS: SlotStops = [
  0, 1, 2, 3, 4,
];

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(value: number): number {
  const x = clamp01(value);

  return x * x * (3 - 2 * x);
}

function smootherstep(value: number): number {
  const x = clamp01(value);

  return x * x * x * (x * (x * 6 - 15) + 10);
}

export function createSlotMotionPlan(
  result: SlotsResult,
  previous: SlotStops,
  turbo: boolean,
): SlotMotionPlan {
  const timings = turbo
    ? TURBO_TIMING
    : NORMAL_TIMING;

  const stopTimes: SlotStops = [0, 0, 0, 0, 0];

  let scatterCount = 0;

  let suspenseAt: number | null = null;
  let suspenseReel: number | null = null;

  for (let reel = 0; reel < 5; reel++) {
    const suspenseDelay =
      suspenseReel !== null && reel > suspenseReel
        ? timings.suspenseExtra
        : 0;

    const stop =
      timings.firstStop +
      reel * timings.stagger +
      suspenseDelay;

    stopTimes[reel] = stop;

    if (result.matrix[reel]!.includes("SCATTER")) {
      scatterCount++;
    }

    if (
      scatterCount === 2 &&
      suspenseAt === null &&
      reel < 4
    ) {
      suspenseAt = stop + timings.rebound;
      suspenseReel = reel;
    }
  }

  return {
    timings,
    from: [...previous],
    to: [...result.stops],
    stopTimes,
    suspenseAt,
    suspenseReel,
    duration:
      stopTimes[4] +
      timings.rebound +
      timings.settle,
    turbo,
  };
}

export function sampleReelAngle(
  plan: SlotMotionPlan,
  reel: number,
  elapsed: number,
): number {
  const start = stopAngle(plan.from[reel]!);

  const target = stopAngle(plan.to[reel]!);

  const stopAt = plan.stopTimes[reel]!;

  const windup = plan.timings.windup;

  const rebound = plan.timings.rebound;

  const reverse = SLOT_ANGLE * 0.44;

  if (elapsed <= 0) {
    return start;
  }

  if (elapsed < windup) {
    return (
      start -
      reverse * smoothstep(elapsed / windup)
    );
  }

  const rotations = plan.turbo
    ? 2 + reel * 0.22
    : 4 + reel * 0.38;

  const turns = Math.ceil(rotations);

  const difference =
    ((target - start) % TAU + TAU) % TAU;

  const finalAngle =
    start + turns * TAU + difference;

  if (elapsed < stopAt) {
    const progress = clamp01(
      (elapsed - windup) / (stopAt - windup),
    );

    // Квинтический профиль: нулевая скорость
    // в начале и в конце основного вращения.
    const motion = smootherstep(progress);

    return (
      start -
      reverse +
      (finalAngle - start + reverse) * motion
    );
  }

  if (elapsed < stopAt + rebound) {
    const t = (elapsed - stopAt) / rebound;

    const spring =
      Math.sin(Math.PI * 2 * t) *
      Math.pow(1 - t, 2) *
      SLOT_ANGLE *
      0.22;

    return finalAngle + spring;
  }

  // Возвращаем канонический угол.
  // Лишние полные обороты визуально идентичны.
  return target;
}

export function sampleLeverAngle(
  elapsed: number,
  turbo: boolean,
): number {
  const duration = turbo ? 240 : 440;

  if (elapsed <= 0 || elapsed >= duration) {
    return 0;
  }

  const progress = elapsed / duration;

  if (progress < 0.42) {
    return -1.02 * smoothstep(progress / 0.42);
  }

  const release = (progress - 0.42) / 0.58;

  return (
    -1.02 *
    Math.exp(-5.5 * release) *
    Math.cos(8 * release) *
    (1 - release)
  );
}

export function stoppedReels(
  plan: SlotMotionPlan,
  elapsed: number,
): number {
  let count = 0;

  for (const stop of plan.stopTimes) {
    if (elapsed >= stop) {
      count++;
    }
  }

  return count;
}

export function isSlotSuspense(
  plan: SlotMotionPlan,
  elapsed: number,
): boolean {
  return (
    plan.suspenseAt !== null &&
    elapsed >= plan.suspenseAt &&
    elapsed < plan.stopTimes[4]!
  );
}
