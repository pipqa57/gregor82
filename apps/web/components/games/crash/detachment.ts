import * as THREE from "three";

import type {
  FlightRenderFrame,
} from "./flightFrame";

export interface CapsuleLaunch {
  position: THREE.Vector3;

  velocity: THREE.Vector3;

  normal: THREE.Vector3;
}

export function createCapsuleLaunch():
  CapsuleLaunch {
  return {
    position: new THREE.Vector3(),

    velocity: new THREE.Vector3(),

    normal: new THREE.Vector3(),
  };
}

export function sampleCapsuleLaunch(
  frame: FlightRenderFrame,

  slot: 0 | 1,

  out: CapsuleLaunch,
): void {
  const sign = slot === 0 ? -1 : 1;

  out.position
    .set(
      sign * 0.42,

      0.1,

      0.22,
    )
    .applyQuaternion(
      frame.pose.quaternion,
    )
    .add(
      frame.pose.position,
    );

  out.normal
    .set(sign, 0, 0.15)
    .normalize()
    .applyQuaternion(
      frame.pose.quaternion,
    );

  out.velocity
    .copy(
      frame.pose.velocity,
    )
    .multiplyScalar(0.42)
    .addScaledVector(
      out.normal,

      2.25,
    );
}
