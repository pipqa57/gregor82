import * as THREE from "three";
import * as CANNON from "cannon-es";

export interface PhysicsFrame {
  position: [number, number, number];
  quaternion: [number, number, number, number];
}

export interface Trajectory {
  frames: PhysicsFrame[];
  step: number;
  duration: number;
}

export function captureFrame(
  body: CANNON.Body
): PhysicsFrame {
  return {
    position: [
      body.position.x,
      body.position.y,
      body.position.z
    ],

    quaternion: [
      body.quaternion.x,
      body.quaternion.y,
      body.quaternion.z,
      body.quaternion.w
    ]
  };
}

export class TrajectoryPlayer {
  private readonly fromPosition = new THREE.Vector3();
  private readonly toPosition = new THREE.Vector3();

  private readonly fromRotation = new THREE.Quaternion();
  private readonly toRotation = new THREE.Quaternion();

  constructor(
    readonly trajectory: Trajectory
  ) {}

  apply(
    object: THREE.Object3D,
    time: number
  ): boolean {
    const { frames, step, duration } = this.trajectory;

    if (!frames.length) return true;

    const frame = Math.max(0, time / step);

    const index = Math.min(
      frames.length - 1,
      Math.floor(frame)
    );

    const next = Math.min(
      frames.length - 1,
      index + 1
    );

    const alpha = Math.min(
      1,
      Math.max(0, frame - index)
    );

    const a = frames[index];
    const b = frames[next];

    this.fromPosition.fromArray(a.position);
    this.toPosition.fromArray(b.position);

    this.fromRotation.fromArray(a.quaternion);
    this.toRotation.fromArray(b.quaternion);

    object.position.lerpVectors(
      this.fromPosition,
      this.toPosition,
      alpha
    );

    object.quaternion.slerpQuaternions(
      this.fromRotation,
      this.toRotation,
      alpha
    );

    return time >= duration;
  }
}
