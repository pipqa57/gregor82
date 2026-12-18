import {
  describe,
  it,
  expect
} from "vitest";

import * as THREE from "three";

import {
  simulateDice
} from "../scenes/physics/dicePhysics";

import {
  simulateRoulette,
  ROULETTE
} from "../scenes/physics/roulettePhysics";

import { WHEEL } from "../shared/fair";

const normals: Record<
  number,
  [number, number, number]
> = {
  1: [0, 0, 1],
  2: [0, 1, 0],
  3: [1, 0, 0],
  4: [-1, 0, 0],
  5: [0, -1, 0],
  6: [0, 0, -1]
};

describe("Физика кубика", () => {
  it.each([1, 2, 3, 4, 5, 6])(
    "правильно показывает грань %i",
    face => {
      const simulation = simulateDice(face);

      const last = simulation.frames[
        simulation.frames.length - 1
      ];

      const quaternion = new THREE.Quaternion()
        .fromArray(last.quaternion);

      const normal = new THREE.Vector3(
        ...normals[face]
      );

      normal.applyQuaternion(
        simulation.markingRotation
      );

      normal.applyQuaternion(quaternion);

      expect(normal.y).toBeGreaterThan(0.998);

      expect(simulation.duration).toBeGreaterThan(0);

      expect(simulation.frames.length)
        .toBeGreaterThan(10);

      for (const frame of simulation.frames) {
        expect(frame.position.every(Number.isFinite))
          .toBe(true);

        expect(frame.quaternion.every(Number.isFinite))
          .toBe(true);
      }
    },
    15000
  );
});

describe("Физика рулетки", () => {
  it.each([0, 1, 7, 17, 24, 32, 36])(
    "попадает в серверный сектор %i",
    number => {
      const simulation = simulateRoulette(number);

      const last = simulation.frames[
        simulation.frames.length - 1
      ];

      const [x, , z] = last.position;

      const radius = Math.hypot(x, z);

      expect(radius)
        .toBeGreaterThan(ROULETTE.innerRadius);

      expect(radius)
        .toBeLessThan(ROULETTE.dividerEnd);

      const angle =
        Math.atan2(-z, x) +
        simulation.offset;

      const step = Math.PI * 2 / 37;

      const index = (
        Math.round((angle - Math.PI / 2) / step) %
        37 + 37
      ) % 37;

      expect(WHEEL[index]).toBe(number);

      expect(simulation.duration).toBeGreaterThan(0);
    },
    30000
  );
});
