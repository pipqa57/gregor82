import * as THREE from "three";

import type {
  FlightRenderFrame,
} from "./flightFrame";

export interface FlightEnvironment {
  launch: number;

  atmosphere: number;

  stratosphere: number;

  space: number;

  highSpeed: number;

  altitude: number;

  speed: number;

  rocketPosition: THREE.Vector3;
}

export function createFlightEnvironment():
  FlightEnvironment {
  return {
    launch: 0,

    atmosphere: 1,

    stratosphere: 0,

    space: 0,

    highSpeed: 0,

    altitude: 0,

    speed: 0,

    rocketPosition: new THREE.Vector3(),
  };
}

export function updateFlightEnvironment(
  frame: FlightRenderFrame,

  environment: FlightEnvironment,
) {
  const multiplier = Math.max(
    1,

    frame.multiplierX100 / 100,
  );

  const atmosphereEnd =
    THREE.MathUtils.smoothstep(
      multiplier,

      1.35,

      2.3,
    );

  const spaceStart =
    THREE.MathUtils.smoothstep(
      multiplier,

      2.7,

      4.6,
    );

  environment.launch =
    THREE.MathUtils.smoothstep(
      frame.elapsedSeconds,

      0,

      2.8,
    );

  environment.atmosphere =
    1 - atmosphereEnd;

  environment.stratosphere =
    atmosphereEnd * (1 - spaceStart);

  environment.space = spaceStart;

  environment.highSpeed =
    THREE.MathUtils.smoothstep(
      multiplier,

      5,

      20,
    );

  environment.altitude =
    frame.pose.height;

  environment.speed =
    frame.pose.speed;

  environment.rocketPosition.copy(
    frame.pose.position,
  );
}
