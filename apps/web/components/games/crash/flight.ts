import * as THREE from "three";

import {
  CRASH_GROWTH,
  type CrashPhase,
} from "@orbit/shared";

import {
  smoothstep,
} from "@/lib/graphics/procedural";

export interface FlightFrame {
  phase: CrashPhase;

  roundId: string;

  elapsed: number;

  multiplier: number;

  altitude: number;

  waitingSeconds: number;

  explosionAge: number;

  position: THREE.Vector3;

  velocity: THREE.Vector3;

  rotation: number;

  intensity: number;
}

export function createFlightFrame(): FlightFrame {
  return {
    phase: "WAITING",

    roundId: "",

    elapsed: 0,

    multiplier: 1,

    altitude: 0,

    waitingSeconds: 5,

    explosionAge: 0,

    position: new THREE.Vector3(0, 2.3, 0),

    velocity: new THREE.Vector3(0, 1, 0),

    rotation: 0,

    intensity: 0,
  };
}

export function sampleFlightPosition(
  seconds: number,
  output: THREE.Vector3,
): THREE.Vector3 {
  const t = Math.max(
    0,
    seconds,
  );

  const horizontal =
    0.85 * t +
    0.13 * t * t +
    17 * (1 - Math.exp(-0.13 * t));

  const vertical =
    2.3 +
    0.8 * t +
    2.2 * (
      Math.exp(0.045 * t) - 1
    ) +
    0.21 * t * t;

  const depth =
    -0.52 * t -
    1.35 * Math.sin(t * 0.16);

  const ignition = smoothstep(
    0,
    1.35,
    t,
  );

  output.set(
    horizontal * ignition,
    2.3 + (vertical - 2.3) * ignition,
    depth * ignition,
  );

  return output;
}

export function updateFlight(
  frame: FlightFrame,
  seconds: number,
): void {
  frame.elapsed = Math.max(
    0,
    seconds,
  );

  sampleFlightPosition(
    frame.elapsed,
    frame.position,
  );

  const t = frame.elapsed;

  const vx =
    0.85 +
    0.26 * t +
    2.21 * Math.exp(-0.13 * t);

  const vy =
    0.8 +
    0.099 * Math.exp(0.045 * t) +
    0.42 * t;

  const vz =
    -0.52 -
    0.216 * Math.cos(t * 0.16);

  frame.velocity.set(
    vx,
    vy,
    vz,
  );

  const tilt = Math.atan2(
    vx,
    vy,
  );

  frame.rotation =
    -tilt *
    smoothstep(0.35, 3.2, t);

  frame.altitude =
    frame.position.y - 2.3;

  frame.multiplier =
    Math.exp(CRASH_GROWTH * t);

  frame.intensity = Math.min(
    1,
    Math.log(frame.multiplier) /
    Math.log(15),
  );
}
