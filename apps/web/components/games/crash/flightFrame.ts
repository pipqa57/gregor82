import * as THREE from "three";

import type {
  CrashPhase,
} from "@orbit/shared";

import {
  createKinematics,

  type RocketKinematics,
} from "./flightMath";

export interface FlightRenderFrame {
  roundId: string;

  phase: CrashPhase;

  elapsedSeconds: number;

  multiplierX100: number;

  pose: RocketKinematics;

  nozzleWorld: THREE.Vector3;

  explosionPosition: THREE.Vector3;

  explosionAt: number;

  explosionAge: number;

  explosionPower: number;

  isFlying: boolean;

  isVisible: boolean;

  initialized: boolean;

  roundChanged: boolean;
}

export function createFlightRenderFrame():
  FlightRenderFrame {
  return {
    roundId: "",

    phase: "WAITING",

    elapsedSeconds: 0,

    multiplierX100: 100,

    pose: createKinematics(),

    nozzleWorld: new THREE.Vector3(),

    explosionPosition: new THREE.Vector3(),

    explosionAt: 0,

    explosionAge: 0,

    explosionPower: 0,

    isFlying: false,

    isVisible: true,

    initialized: false,

    roundChanged: false,
  };
}
