import type {
  PlinkoBall,
  PlinkoRows,
} from "@orbit/shared";

import {
  PRESENTATION,
  ballWindow,
} from "@/lib/presentation/timeline";

export const PLINKO = {
  width: 9.5,
  top: 3.65,
  bottom: -3.25,
  pinZ: 0.1,
  ballZ: 0.31,
} as const;

export interface BallTrack {
  id: string;
  rows: PlinkoRows;
  ball: PlinkoBall;

  startsAt: number;
  impactsAt: number;
  endsAt: number;

  x: Float32Array;
  y: Float32Array;

  pinIndices: Int32Array;

  spacing: number;
  rowSpacing: number;
}

export interface BallPose {
  x: number;
  y: number;
  z: number;
  scale: number;
  segment: number;
  visible: boolean;
}

export function pinIndex(row: number, column: number) {
  return row * (row + 1) / 2 + column;
}

export function boardSpacing(rows: number) {
  return PLINKO.width / (rows + 1);
}

export function rowSpacing(rows: number) {
  return (PLINKO.top - PLINKO.bottom) / rows;
}

export function pinX(
  row: number,
  column: number,
  spacing: number,
) {
  return (column - row * 0.5) * spacing;
}

export function pinY(row: number, spacing: number) {
  return PLINKO.top - row * spacing;
}

export function createBallTrack(
  jobId: string,
  startsAt: number,
  rows: PlinkoRows,
  ball: PlinkoBall,
): BallTrack {
  if (ball.path.length !== rows) {
    throw new Error("Некорректная длина пути Plinko");
  }

  const spacing = boardSpacing(rows);
  const vertical = rowSpacing(rows);

  const x = new Float32Array(rows + 1);
  const y = new Float32Array(rows + 1);

  const pinIndices = new Int32Array(rows);

  let column = 0;

  for (let row = 0; row < rows; row++) {
    x[row] = pinX(row, column, spacing);
    y[row] = pinY(row, vertical);

    pinIndices[row] = pinIndex(row, column);

    column += ball.path[row];
  }

  if (column !== ball.bucket) {
    throw new Error(
      "Серверный путь не соответствует приёмнику",
    );
  }

  x[rows] = pinX(rows, ball.bucket, spacing);
  y[rows] = PLINKO.bottom;

  const window = ballWindow(
    startsAt,
    rows,
    ball.index,
  );

  return {
    id: `${jobId}:${ball.index}`,
    rows,
    ball,

    startsAt: window.startsAt,
    impactsAt: window.impactsAt,
    endsAt: window.endsAt,

    x,
    y,
    pinIndices,

    spacing,
    rowSpacing: vertical,
  };
}

export function sampleBall(
  track: BallTrack,
  now: number,
  out: BallPose,
): void {
  const t = now - track.startsAt;

  const timings = PRESENTATION.PLINKO;

  out.visible = t >= 0 && now < track.endsAt;
  out.segment = -1;
  out.scale = 1;
  out.z = PLINKO.ballZ;

  if (!out.visible) return;

  if (t < timings.release) {
    const u = t / timings.release;

    out.x = 0;

    out.y =
      track.y[0] + 0.88 * (1 - u * u);

    out.scale = 0.7 + u * 0.3;

    return;
  }

  const elapsed = t - timings.release;

  const segment = Math.floor(
    elapsed / timings.rowDuration,
  );

  out.segment = segment;

  if (segment >= track.rows) {
    const u = Math.min(
      1,
      (now - track.impactsAt) / timings.landing,
    );

    out.x = track.x[track.rows];

    out.y =
      PLINKO.bottom -
      0.19 * u +
      Math.sin(u * Math.PI * 2) *
        Math.exp(-5 * u) *
        0.11;

    out.scale = 1 - u * u;

    return;
  }

  const u =
    (elapsed - segment * timings.rowDuration) /
    timings.rowDuration;

  const startX = track.x[segment];
  const endX = track.x[segment + 1];

  const startY = track.y[segment];
  const endY = track.y[segment + 1];

  const lift = track.rowSpacing * 0.36;

  out.x = startX + (endX - startX) * u;

  out.y =
    startY +
    (endY - startY) * u +
    4 * lift * u * (1 - u);

  out.z =
    PLINKO.ballZ +
    Math.sin(u * Math.PI) * 0.035;
}
