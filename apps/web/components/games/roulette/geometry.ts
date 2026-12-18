import * as THREE from "three";

import {
  EUROPEAN_WHEEL,
} from "@orbit/shared";

export const TAU = Math.PI * 2;

export const POCKET_COUNT =
  EUROPEAN_WHEEL.length;

export const POCKET_ANGLE =
  TAU / POCKET_COUNT;

export const WHEEL = {
  outerRadius: 4.48,

  trackRadius: 3.88,

  diamondRadius: 3.43,

  numberOuterRadius: 3.14,

  numberInnerRadius: 2.68,

  pocketOuterRadius: 2.65,

  pocketInnerRadius: 2.04,

  pocketRadius: 2.345,

  pocketHeight: 0.34,

  ballRadius: 0.108,
} as const;

export function normalizeAngle(
  angle: number,
): number {
  return (
    (angle % TAU) + TAU
  ) % TAU;
}

export function shortestAngle(
  angle: number,
): number {
  return Math.atan2(
    Math.sin(angle),
    Math.cos(angle),
  );
}

export function pocketCenter(
  index: number,
): number {
  return index * POCKET_ANGLE;
}

export function numberIndex(
  number: number,
): number {
  return EUROPEAN_WHEEL.findIndex(
    (value) => value === number,
  );
}

export function polar(
  radius: number,
  angle: number,
  height: number,
  output: THREE.Vector3,
): THREE.Vector3 {
  return output.set(
    Math.sin(angle) * radius,

    height,

    Math.cos(angle) * radius,
  );
}

export function lathe(
  profile: Array<[number, number]>,
  segments = 160,
): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    profile.map(
      ([radius, height]) =>
        new THREE.Vector2(
          radius,
          height,
        ),
    ),

    segments,
  );
}

export function sectorGeometry(
  inner: number,
  outer: number,
  span: number,
  height: number,
): THREE.BufferGeometry {
  const geometry =
    new THREE.BufferGeometry();

  const positions: number[] = [];

  const uvs: number[] = [];

  const indices: number[] = [];

  const segments = 8;

  for (
    let index = 0;
    index <= segments;
    index++
  ) {
    const progress =
      index / segments;

    const angle =
      -span / 2 +
      progress * span;

    const x = Math.sin(angle);

    const z = Math.cos(angle);

    positions.push(
      x * inner,
      height,
      z * inner,

      x * outer,
      height,
      z * outer,
    );

    uvs.push(
      progress,
      0,

      progress,
      1,
    );

    if (index < segments) {
      const offset = index * 2;

      indices.push(
        offset,
        offset + 1,
        offset + 2,

        offset + 1,
        offset + 3,
        offset + 2,
      );
    }
  }

  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      positions,
      3,
    ),
  );

  geometry.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(
      uvs,
      2,
    ),
  );

  geometry.setIndex(indices);

  geometry.computeVertexNormals();

  return geometry;
}
