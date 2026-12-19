import {
  describe,

  expect,

  it,
} from "vitest";

import * as THREE from "three";

import {
  calculateCameraComposition,

  createCameraComposition,
} from "../../apps/web/components/games/crash/cameraMath";

import {
  FLIGHT_CONFIG,
} from "../../apps/web/components/games/crash/flightMath";

describe("Crash — cinematic framing", () => {
  const resolutions = [
    [1920, 1080],

    [1440, 900],

    [1200, 700],

    [900, 680],

    [768, 580],

    [430, 510],

    [390, 480],

    [340, 420],
  ];

  for (const [width, height] of resolutions) {
    it(`ракета находится справа и ниже HUD: ${width}×${height}`, () => {
      const aspect = width / height;

      const composition =
        createCameraComposition();

      for (const progress of [
        0,

        0.25,

        0.5,

        0.75,

        1,
      ]) {
        calculateCameraComposition(
          aspect,

          46,

          12,

          progress,

          composition,
        );

        const camera =
          new THREE.PerspectiveCamera(
            46,

            aspect,

            0.05,

            1800,
          );

        camera.position.set(
          -composition.offsetX,

          composition.offsetY,

          composition.distance,
        );

        camera.lookAt(
          -composition.offsetX,

          composition.offsetY,

          0,
        );

        camera.updateProjectionMatrix();

        camera.updateMatrixWorld();

        const projected = new THREE.Vector3(
          0,
          0,
          0,
        ).project(camera);

        const screenX =
          (projected.x + 1) * 0.5;

        const screenY =
          (1 - projected.y) * 0.5;

        expect(screenX).toBeCloseTo(
          composition.screenX,

          6,
        );

        expect(screenY).toBeCloseTo(
          composition.screenY,

          6,
        );

        expect(screenX).toBeGreaterThan(0.58);

        expect(screenY).toBeGreaterThan(0.56);

        expect(screenX).toBeLessThan(0.8);

        expect(screenY).toBeLessThan(0.78);
      }
    });
  }

  it("расстояние до модели учитывает ограничивающий радиус", () => {
    const composition =
      createCameraComposition();

    calculateCameraComposition(
      0.45,

      43,

      10,

      1,

      composition,
    );

    expect(
      composition.distance,
    ).toBeGreaterThan(
      FLIGHT_CONFIG.rocketBoundingRadius,
    );
  });
});
