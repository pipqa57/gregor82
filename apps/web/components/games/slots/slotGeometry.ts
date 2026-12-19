import { SLOT_STRIP_LENGTH } from "@orbit/shared";

export const TAU = Math.PI * 2;

export const SLOT_ANGLE = TAU / SLOT_STRIP_LENGTH;

export const REEL_RADIUS = 2.56;

export const REEL_WIDTH = 1.54;

export const REEL_GAP = 0.075;

export const REEL_PITCH = REEL_WIDTH + REEL_GAP;

export const REEL_CENTER_Y = 0.08;

export const REEL_CENTER_Z = -2.56;

export const REEL_FRONT_Z =
  REEL_CENTER_Z + REEL_RADIUS;

export const WINDOW_HALF_HEIGHT =
  REEL_RADIUS * Math.sin(SLOT_ANGLE * 1.5);

export const MACHINE_WIDTH = 9.35;

export const MACHINE_HEIGHT = 5.75;

export function reelX(reel: number): number {
  return (reel - 2) * REEL_PITCH;
}

export function cellY(row: number): number {
  return (
    REEL_CENTER_Y +
    REEL_RADIUS * Math.sin((1 - row) * SLOT_ANGLE)
  );
}

export function cellZ(row: number): number {
  return (
    REEL_CENTER_Z +
    REEL_RADIUS * Math.cos((1 - row) * SLOT_ANGLE)
  );
}

export function cellPosition(
  reel: number,
  row: number,
  lift = 0,
): [number, number, number] {
  return [
    reelX(reel),
    cellY(row),
    cellZ(row) + lift,
  ];
}

export function stopAngle(stop: number): number {
  return (stop + 0.5) * SLOT_ANGLE;
}
