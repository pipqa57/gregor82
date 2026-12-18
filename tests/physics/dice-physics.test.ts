import {
  describe,
  expect,
  it,
} from "vitest";

import * as THREE from "three";

import {
  simulateDice,
} from "../../apps/web/components/games/dice/physics";

import {
  DICE_PHYSICS,
  validDiceSimulation,
} from "../../apps/web/components/games/dice/protocol";

const normals: Record<
  number,
  [number, number, number]
> = {
  1: [0, 1, 0],
  6: [0, -1, 0],

  2: [1, 0, 0],
  5: [-1, 0, 0],

  3: [0, 0, 1],
  4: [0, 0, -1],
};

function finalUpperFace(
  body: THREE.Quaternion,
  marks: THREE.Quaternion,
) {
  let best = 0;
  let maximum = -Infinity;

  for (let value = 1; value <= 6; value++) {
    const normal = new THREE.Vector3(
      ...normals[value],
    );

    normal.applyQuaternion(marks);

    normal.applyQuaternion(body);

    if (normal.y > maximum) {
      maximum = normal.y;

      best = value;
    }
  }

  return {
    face: best,
    alignment: maximum,
  };
}

describe("Cannon-es Dice", () => {
  it("все 36 комбинаций соответствуют верхним граням", () => {
    for (let a = 1; a <= 6; a++) {
      for (let b = 1; b <= 6; b++) {
        const data = simulateDice({
          id: `${a}:${b}`,

          seed: 3049 + a * 31 + b,

          dice: [a, b],
        });

        expect(
          validDiceSimulation(data),
        ).toBe(true);

        const last =
          (data.frameCount - 1) *
          DICE_PHYSICS.stride;

        for (let die = 0; die < 2; die++) {
          const offset = last + die * 7;

          const body = new THREE.Quaternion(
            data.frames[offset + 3],
            data.frames[offset + 4],
            data.frames[offset + 5],
            data.frames[offset + 6],
          ).normalize();

          const marks = new THREE.Quaternion(
            ...data.markings[die],
          );

          const top = finalUpperFace(
            body,
            marks,
          );

          expect(top.face).toBe(
            die === 0 ? a : b,
          );

          expect(
            top.alignment,
          ).toBeGreaterThan(0.996);

          expect(
            data.frames[offset + 1],
          ).toBeCloseTo(
            DICE_PHYSICS.half,
            1,
          );
        }
      }
    }
  }, 120000);

  it("не содержит NaN и бесконечных координат", () => {
    const data = simulateDice({
      id: "finite",

      seed: 53486,

      dice: [3, 5],
    });

    for (const value of data.frames) {
      expect(Number.isFinite(value)).toBe(true);
    }
  });

  it("одинаковый вход воспроизводит траекторию", () => {
    const input = {
      id: "deterministic",

      seed: 712881,

      dice: [4, 2] as [number, number],
    };

    const first = simulateDice(input);

    const second = simulateDice(input);

    expect(first.frames).toEqual(second.frames);

    expect(first.markings).toEqual(
      second.markings,
    );
  });

  it("кости не выходят за физическую арену", () => {
    const data = simulateDice({
      id: "arena",

      seed: 3726,

      dice: [6, 6],
    });

    for (
      let frame = 0;
      frame < data.frameCount;
      frame++
    ) {
      for (let die = 0; die < 2; die++) {
        const offset =
          frame * DICE_PHYSICS.stride +
          die * 7;

        const x = data.frames[offset];
        const y = data.frames[offset + 1];
        const z = data.frames[offset + 2];

        expect(
          Math.abs(x),
        ).toBeLessThanOrEqual(
          DICE_PHYSICS.arenaX + 0.05,
        );

        expect(
          Math.abs(z),
        ).toBeLessThanOrEqual(
          DICE_PHYSICS.arenaZ + 0.05,
        );

        expect(y).toBeGreaterThan(0.35);
      }
    }
  });
});
