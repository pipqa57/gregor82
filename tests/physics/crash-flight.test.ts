import {
  describe,

  expect,

  it,
} from "vitest";

import * as THREE from "three";

import {
  FLIGHT_CONFIG,

  createKinematics,

  sampleRocketFlight,

  flightHeight,
} from "../../apps/web/components/games/crash/flightMath";

describe("Crash — flight mathematics", () => {
  it("ракета находится на стартовой позиции при t=0", () => {
    const pose = createKinematics();

    sampleRocketFlight(0, pose);

    expect(pose.position.x).toBeCloseTo(
      FLIGHT_CONFIG.launchX,

      8,
    );

    expect(pose.position.y).toBeCloseTo(
      FLIGHT_CONFIG.launchY,

      8,
    );

    expect(pose.tangent.y).toBeCloseTo(1, 8);
  });

  it("начальное движение почти вертикально", () => {
    const pose = createKinematics();

    sampleRocketFlight(0.5, pose);

    const angle = THREE.MathUtils.radToDeg(
      pose.angle,
    );

    expect(angle).toBeGreaterThan(80);

    expect(angle).toBeLessThan(90);
  });

  it("выходит на естественную дугу вправо-вверх", () => {
    const pose = createKinematics();

    sampleRocketFlight(5, pose);

    const angle = THREE.MathUtils.radToDeg(
      pose.angle,
    );

    expect(angle).toBeGreaterThanOrEqual(40);

    expect(angle).toBeLessThanOrEqual(55);
  });

  it("нос совпадает с реальной касательной", () => {
    const pose = createKinematics();

    const nose = new THREE.Vector3();

    const velocity = new THREE.Vector3();

    for (
      let t = 0.01;
      t <= 85;
      t += 0.031
    ) {
      sampleRocketFlight(t, pose);

      nose
        .set(0, 1, 0)
        .applyQuaternion(pose.quaternion)
        .normalize();

      velocity
        .copy(pose.velocity)
        .normalize();

      expect(
        nose.dot(velocity),
      ).toBeGreaterThan(0.999999);
    }
  });

  it("сопло направлено строго против движения", () => {
    const pose = createKinematics();

    const exhaust = new THREE.Vector3();

    for (
      let t = 0.1;
      t <= 85;
      t += 0.05
    ) {
      sampleRocketFlight(t, pose);

      exhaust
        .subVectors(
          pose.nozzle,

          pose.position,
        )
        .normalize();

      expect(
        exhaust.dot(pose.tangent),
      ).toBeLessThan(-0.999999);
    }
  });

  it("расстояние между центром корпуса и соплом постоянно", () => {
    const pose = createKinematics();

    for (
      let t = 0;
      t <= 85;
      t += 0.051
    ) {
      sampleRocketFlight(t, pose);

      const distance =
        pose.position.distanceTo(pose.nozzle);

      expect(distance).toBeCloseTo(
        Math.abs(
          FLIGHT_CONFIG.nozzleLocalY,
        ),

        7,
      );
    }
  });

  it("аналитическая касательная совпадает с численной производной", () => {
    const before = createKinematics();

    const after = createKinematics();

    const center = createKinematics();

    const derivative = new THREE.Vector3();

    const epsilon = 0.0001;

    for (
      let t = 0.05;
      t <= 80;
      t += 0.15
    ) {
      sampleRocketFlight(
        t - epsilon,

        before,
      );

      sampleRocketFlight(
        t + epsilon,

        after,
      );

      sampleRocketFlight(t, center);

      derivative
        .subVectors(
          after.position,

          before.position,
        )
        .normalize();

      expect(
        derivative.dot(center.tangent),
      ).toBeGreaterThan(0.99999);
    }
  });

  it("ракета не движется назад", () => {
    const pose = createKinematics();

    let previousX = -Infinity;

    let previousY = -Infinity;

    for (
      let t = 0;
      t <= 85;
      t += 1 / 60
    ) {
      sampleRocketFlight(t, pose);

      expect(
        pose.position.x,
      ).toBeGreaterThanOrEqual(previousX);

      expect(
        pose.position.y,
      ).toBeGreaterThanOrEqual(previousY);

      previousX = pose.position.x;

      previousY = pose.position.y;
    }
  });

  it("высота всегда конечна", () => {
    for (
      let seconds = 0;
      seconds <= 120;
      seconds += 0.025
    ) {
      expect(
        Number.isFinite(
          flightHeight(seconds),
        ),
      ).toBe(true);
    }
  });
});
