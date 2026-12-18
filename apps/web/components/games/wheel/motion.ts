import type { WheelSector } from "@orbit/shared";

export const TAU = Math.PI * 2;

export function normalizeAngle(angle: number) {
  return ((angle % TAU) + TAU) % TAU;
}

export interface WheelMotion {
  startAngle: number;
  endAngle: number;
  startsAt: number;
  endsAt: number;
}

export interface WheelPose {
  angle: number;
  speed: number;
  progress: number;
}

export function createWheelMotion(
  initialAngle: number,
  target: WheelSector,
  startsAt: number,
  endsAt: number,
): WheelMotion {
  const desired = normalizeAngle(
    Math.PI / 2 - target.centerAngle,
  );

  const delta = normalizeAngle(
    desired - initialAngle,
  );

  const rotations = 7;

  return {
    startAngle: initialAngle,
    endAngle:
      initialAngle +
      rotations * TAU +
      delta,

    startsAt,
    endsAt,
  };
}

export function sampleWheel(
  motion: WheelMotion,
  now: number,
  out: WheelPose,
) {
  const duration =
    motion.endsAt - motion.startsAt;

  const u = Math.min(
    1,
    Math.max(
      0,
      (now - motion.startsAt) / duration,
    ),
  );

  const acceleration = 0.11;

  const velocityMaximum =
    1 / (
      acceleration * 0.5 +
      (1 - acceleration) / 3
    );

  let distance: number;
  let velocity: number;

  if (u < acceleration) {
    const t = u / acceleration;

    distance =
      velocityMaximum *
      acceleration *
      t * t *
      0.5;

    velocity =
      velocityMaximum * t;
  } else {
    const t =
      (u - acceleration) /
      (1 - acceleration);

    distance =
      velocityMaximum *
      acceleration *
      0.5 +
      velocityMaximum *
        (1 - acceleration) *
        (1 - (1 - t) ** 3) /
        3;

    velocity =
      velocityMaximum * (1 - t) ** 2;
  }

  const travel =
    motion.endAngle - motion.startAngle;

  out.progress = u;

  out.angle =
    u === 1
      ? motion.endAngle
      : motion.startAngle + travel * distance;

  out.speed =
    u === 1
      ? 0
      : travel * velocity / (duration * 0.001);
}

export function crossingsBetween(
  previousAngle: number,
  currentAngle: number,
  sectors: readonly WheelSector[],
): number {
  if (currentAngle <= previousAngle) return 0;

  let impacts = 0;

  for (const sector of sectors) {
    const base = Math.PI / 2 - sector.startAngle;

    const before = Math.floor(
      (previousAngle - base) / TAU,
    );

    const after = Math.floor(
      (currentAngle - base) / TAU,
    );

    impacts += Math.max(0, after - before);
  }

  return impacts;
}
