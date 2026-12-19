import * as THREE from "three";

export const FLIGHT_CONFIG = {
  initialAngleDegrees: 85,

  cruiseAngleDegrees: 46,

  turnDistance: 5.8,

  initialAcceleration: 5.6,

  accelerationGrowth: 0.026,

  launchX: 0,

  launchY: 0,

  launchZ: 0,

  nozzleLocalY: -1.72,

  rocketBoundingRadius: 2.24,

  minimumFov: 43,

  maximumFov: 59,

  minimumDistance: 10.6,

  maximumDistance: 15.8,
} as const;

export const LOCAL_UP = new THREE.Vector3(
  0,
  1,
  0,
);

const START_SLOPE =
  1 /
  Math.tan(
    THREE.MathUtils.degToRad(
      FLIGHT_CONFIG.initialAngleDegrees,
    ),
  );

const END_SLOPE =
  1 /
  Math.tan(
    THREE.MathUtils.degToRad(
      FLIGHT_CONFIG.cruiseAngleDegrees,
    ),
  );

const SLOPE_DELTA = END_SLOPE - START_SLOPE;

export interface RocketKinematics {
  position: THREE.Vector3;

  velocity: THREE.Vector3;

  tangent: THREE.Vector3;

  quaternion: THREE.Quaternion;

  nozzle: THREE.Vector3;

  speed: number;

  height: number;

  angle: number;
}

export function createKinematics(): RocketKinematics {
  return {
    position: new THREE.Vector3(),

    velocity: new THREE.Vector3(),

    tangent: new THREE.Vector3(0, 1, 0),

    quaternion: new THREE.Quaternion(),

    nozzle: new THREE.Vector3(),

    speed: 0,

    height: 0,

    angle: Math.PI / 2,
  };
}

export function flightHeight(seconds: number): number {
  const t = Math.max(0, seconds);

  const acceleration =
    FLIGHT_CONFIG.initialAcceleration;

  const growth =
    FLIGHT_CONFIG.accelerationGrowth;

  return (
    acceleration *
    (t * t / (1 + t)) *
    (1 + growth * t)
  );
}

export function verticalVelocity(
  seconds: number,
): number {
  const t = Math.max(0, seconds);

  const acceleration =
    FLIGHT_CONFIG.initialAcceleration;

  const growth =
    FLIGHT_CONFIG.accelerationGrowth;

  const base = t * t / (1 + t);

  const derivative =
    t * (2 + t) /
    ((1 + t) * (1 + t));

  return acceleration * (
    derivative * (1 + growth * t) +
    base * growth
  );
}

export function horizontalDistance(
  height: number,
): number {
  const h = Math.max(0, height);

  const turn = FLIGHT_CONFIG.turnDistance;

  return (
    START_SLOPE * h +
    SLOPE_DELTA * (
      h - turn * Math.atan(h / turn)
    )
  );
}

export function horizontalSlope(
  height: number,
): number {
  const h = Math.max(0, height);

  const turn = FLIGHT_CONFIG.turnDistance;

  return (
    START_SLOPE +
    SLOPE_DELTA *
      (h * h) /
      (turn * turn + h * h)
  );
}

export function sampleRocketFlight(
  seconds: number,

  out: RocketKinematics,
): void {
  const t = Math.max(0, seconds);

  const height = flightHeight(t);

  const distance = horizontalDistance(height);

  const vy = verticalVelocity(t);

  const slope = horizontalSlope(height);

  const vx = vy * slope;

  out.position.set(
    FLIGHT_CONFIG.launchX + distance,

    FLIGHT_CONFIG.launchY + height,

    FLIGHT_CONFIG.launchZ,
  );

  out.velocity.set(vx, vy, 0);

  out.speed = out.velocity.length();

  out.height = height;

  if (t <= 0) {
    out.tangent.set(0, 1, 0);
  } else {
    out.tangent
      .set(slope, 1, 0)
      .normalize();
  }

  out.angle = Math.atan2(
    out.tangent.y,
    out.tangent.x,
  );

  out.quaternion.setFromUnitVectors(
    LOCAL_UP,

    out.tangent,
  );

  out.nozzle
    .set(
      0,
      FLIGHT_CONFIG.nozzleLocalY,
      0,
    )
    .applyQuaternion(out.quaternion)
    .add(out.position);
}
