import * as CANNON from "cannon-es";
import * as THREE from "three";

import {
  captureFrame,
  type Trajectory
} from "./trajectory";

export interface DiceSimulation extends Trajectory {
  markingRotation: THREE.Quaternion;
  impacts: number[];
}

const STEP = 1 / 120;

const NORMALS: Record<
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

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function createWorld() {
  const world = new CANNON.World({
    gravity: new CANNON.Vec3(0, -18, 0),
    allowSleep: true
  });

  const solver = new CANNON.GSSolver();

  solver.iterations = 24;
  solver.tolerance = 0.000001;

  world.solver = solver;

  world.defaultContactMaterial.friction = 0.48;
  world.defaultContactMaterial.restitution = 0.36;

  const floor = new CANNON.Body({
    mass: 0,
    shape: new CANNON.Plane()
  });

  floor.quaternion.setFromEuler(
    -Math.PI / 2,
    0,
    0
  );

  floor.position.y = -1.2;

  world.addBody(floor);

  function wall(
    x: number,
    z: number,
    hx: number,
    hz: number
  ) {
    const body = new CANNON.Body({
      mass: 0,
      shape: new CANNON.Box(
        new CANNON.Vec3(hx, 3, hz)
      ),
      position: new CANNON.Vec3(x, 0, z)
    });

    world.addBody(body);
  }

  wall(-3.2, 0, 0.15, 3.2);
  wall(3.2, 0, 0.15, 3.2);

  wall(0, -2.2, 3.2, 0.15);
  wall(0, 2.2, 3.2, 0.15);

  return world;
}

function getUpperNormal(body: CANNON.Body) {
  const orientation = new THREE.Quaternion(
    body.quaternion.x,
    body.quaternion.y,
    body.quaternion.z,
    body.quaternion.w
  );

  let best = -Infinity;

  const upper = new THREE.Vector3();

  for (const normal of Object.values(NORMALS)) {
    const local = new THREE.Vector3(...normal);

    const world = local
      .clone()
      .applyQuaternion(orientation);

    if (world.y > best) {
      best = world.y;
      upper.copy(local);
    }
  }

  return {
    normal: upper,
    alignment: best
  };
}

function markingQuaternion(
  result: number,
  upper: THREE.Vector3
) {
  const requested = new THREE.Vector3(
    ...NORMALS[result]
  );

  const dot = requested.dot(upper);

  if (dot < -0.999) {
    const axis = Math.abs(requested.x) < 0.5
      ? new THREE.Vector3(1, 0, 0)
      : new THREE.Vector3(0, 1, 0);

    return new THREE.Quaternion().setFromAxisAngle(
      axis,
      Math.PI
    );
  }

  return new THREE.Quaternion().setFromUnitVectors(
    requested,
    upper
  );
}

export function simulateDice(
  result: number
): DiceSimulation {
  if (!Number.isInteger(result) || result < 1 || result > 6) {
    throw new Error("Недопустимая грань");
  }

  for (let attempt = 0; attempt < 16; attempt++) {
    const world = createWorld();

    const half = 0.68;

    const body = new CANNON.Body({
      mass: 0.2,

      shape: new CANNON.Box(
        new CANNON.Vec3(half, half, half)
      ),

      position: new CANNON.Vec3(
        rand(-1.5, -0.8),
        rand(1.5, 2.25),
        rand(-0.5, 0.5)
      ),

      linearDamping: 0.17,
      angularDamping: 0.24,

      allowSleep: true,
      sleepSpeedLimit: 0.12,
      sleepTimeLimit: 0.38
    });

    body.quaternion.setFromEuler(
      rand(0, Math.PI),
      rand(0, Math.PI),
      rand(0, Math.PI)
    );

    body.velocity.set(
      rand(2.5, 5.5),
      rand(0.4, 2.4),
      rand(-1.5, 1.5)
    );

    body.angularVelocity.set(
      rand(7, 18),
      rand(-15, 15),
      rand(7, 19)
    );

    world.addBody(body);

    const frames = [captureFrame(body)];
    const impacts: number[] = [];

    const maxFrames = 120 * 6;

    let previousY = body.velocity.y;

    for (let i = 0; i < maxFrames; i++) {
      world.step(STEP);

      frames.push(captureFrame(body));

      if (
        previousY < -1 &&
        body.velocity.y - previousY > 1.2
      ) {
        impacts.push((i + 1) * STEP);
      }

      previousY = body.velocity.y;

      if (body.sleepState === CANNON.Body.SLEEPING) {
        break;
      }
    }

    const upper = getUpperNormal(body);

    const stable =
      upper.alignment > 0.998 &&
      body.velocity.length() < 0.15 &&
      body.angularVelocity.length() < 0.15;

    if (!stable) continue;

    return {
      frames,
      step: STEP,
      duration: (frames.length - 1) * STEP,

      markingRotation: markingQuaternion(
        result,
        upper.normal
      ),

      impacts
    };
  }

  throw new Error(
    "Не удалось получить устойчивое положение кубика"
  );
}
