import * as CANNON from "cannon-es";

import type {
  DicePhysicsRequest,
  DicePhysicsSuccess,
  QuaternionTuple,
} from "./protocol";

import { DICE_PHYSICS } from "./protocol";

function createRng(seed: number) {
  let state = seed >>> 0;

  return () => {
    state += 0x6d2b79f5;

    let t = state;

    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function faceNormal(value: number): CANNON.Vec3 {
  switch (value) {
    case 1:
      return new CANNON.Vec3(0, 1, 0);

    case 6:
      return new CANNON.Vec3(0, -1, 0);

    case 2:
      return new CANNON.Vec3(1, 0, 0);

    case 5:
      return new CANNON.Vec3(-1, 0, 0);

    case 3:
      return new CANNON.Vec3(0, 0, 1);

    case 4:
      return new CANNON.Vec3(0, 0, -1);

    default:
      throw new Error("Недопустимое значение грани");
  }
}

function topFace(body: CANNON.Body) {
  let bestFace = 1;
  let alignment = -Infinity;

  const transformed = new CANNON.Vec3();

  for (let face = 1; face <= 6; face++) {
    body.quaternion.vmult(
      faceNormal(face),
      transformed,
    );

    if (transformed.y > alignment) {
      bestFace = face;
      alignment = transformed.y;
    }
  }

  return {
    face: bestFace,
    alignment,
  };
}

function markingRotation(
  desiredFace: number,
  actualTop: number,
): QuaternionTuple {
  const from = faceNormal(desiredFace);
  const to = faceNormal(actualTop);

  const quaternion = new CANNON.Quaternion();

  const dot = from.dot(to);

  if (dot > 0.999999) {
    quaternion.set(0, 0, 0, 1);
  } else if (dot < -0.999999) {
    const axis =
      Math.abs(from.x) > 0.5
        ? new CANNON.Vec3(0, 1, 0)
        : new CANNON.Vec3(1, 0, 0);

    quaternion.setFromAxisAngle(axis, Math.PI);
  } else {
    const axis = from.cross(to);

    axis.normalize();

    quaternion.setFromAxisAngle(
      axis,
      Math.PI / 2,
    );
  }

  quaternion.normalize();

  return [
    quaternion.x,
    quaternion.y,
    quaternion.z,
    quaternion.w,
  ];
}

function addBoundary(
  world: CANNON.World,
  material: CANNON.Material,
  position: CANNON.Vec3,
  rotation: [number, number, number],
) {
  const body = new CANNON.Body({
    mass: 0,
    material,
    position,
  });

  body.addShape(new CANNON.Plane());

  body.quaternion.setFromEuler(
    rotation[0],
    rotation[1],
    rotation[2],
  );

  world.addBody(body);
}

function createDie(
  world: CANNON.World,
  material: CANNON.Material,
  index: number,
  random: () => number,
) {
  const side = index === 0 ? -1 : 1;

  const half = DICE_PHYSICS.half;

  const body = new CANNON.Body({
    mass: 0.23,

    material,

    position: new CANNON.Vec3(
      side * (1.27 + random() * 0.23),
      1.39 + random() * 0.32,
      0.94 + random() * 0.22,
    ),

    linearDamping: 0.24,
    angularDamping: 0.31,

    allowSleep: true,
    sleepSpeedLimit: 0.105,
    sleepTimeLimit: 0.31,
  });

  body.addShape(
    new CANNON.Box(
      new CANNON.Vec3(half, half, half),
    ),
  );

  body.quaternion.setFromEuler(
    random() * Math.PI * 2,
    random() * Math.PI * 2,
    random() * Math.PI * 2,
  );

  body.velocity.set(
    -side * (1.65 + random() * 0.95),
    2.55 + random() * 0.85,
    -2.55 - random() * 1.1,
  );

  body.angularVelocity.set(
    (random() - 0.5) * 19,
    side * (5.8 + random() * 6),
    (random() - 0.5) * 23,
  );

  world.addBody(body);

  return body;
}

function pushBody(
  frames: number[],
  body: CANNON.Body,
) {
  const p = body.position;
  const q = body.quaternion;

  frames.push(
    p.x, p.y, p.z,
    q.x, q.y, q.z, q.w,
  );
}

function attemptSimulation(
  request: DicePhysicsRequest,
  attempt: number,
): DicePhysicsSuccess | null {
  const random = createRng(
    request.seed + attempt * 7919,
  );

  const solver = new CANNON.GSSolver();

  solver.iterations = 22;
  solver.tolerance = 0.000001;

  const world = new CANNON.World({
    gravity: new CANNON.Vec3(0, -13.4, 0),
    allowSleep: true,
    solver,
  });

  world.broadphase = new CANNON.SAPBroadphase(world);

  const floor = new CANNON.Material("floor");

  const crystal = new CANNON.Material("crystal");

  world.addContactMaterial(
    new CANNON.ContactMaterial(crystal, floor, {
      friction: 0.48,
      restitution: 0.32,
      contactEquationStiffness: 1e8,
      contactEquationRelaxation: 4,
    }),
  );

  world.addContactMaterial(
    new CANNON.ContactMaterial(crystal, crystal, {
      friction: 0.32,
      restitution: 0.38,
      contactEquationStiffness: 1e8,
      contactEquationRelaxation: 4,
    }),
  );

  addBoundary(
    world,
    floor,
    new CANNON.Vec3(0, 0, 0),
    [-Math.PI / 2, 0, 0],
  );

  addBoundary(
    world,
    floor,
    new CANNON.Vec3(-DICE_PHYSICS.arenaX, 0, 0),
    [0, Math.PI / 2, 0],
  );

  addBoundary(
    world,
    floor,
    new CANNON.Vec3(DICE_PHYSICS.arenaX, 0, 0),
    [0, -Math.PI / 2, 0],
  );

  addBoundary(
    world,
    floor,
    new CANNON.Vec3(0, 0, -DICE_PHYSICS.arenaZ),
    [0, 0, 0],
  );

  addBoundary(
    world,
    floor,
    new CANNON.Vec3(0, 0, DICE_PHYSICS.arenaZ),
    [0, Math.PI, 0],
  );

  const a = createDie(world, crystal, 0, random);
  const b = createDie(world, crystal, 1, random);

  const frames: number[] = [];
  const impacts: number[] = [];

  const frequency = DICE_PHYSICS.frequency;

  let simulationTime = 0;

  let lastImpact = -Infinity;

  const recordImpact = (event: {
    contact: CANNON.ContactEquation;
  }) => {
    const speed = Math.abs(
      event.contact.getImpactVelocityAlongNormal(),
    );

    if (
      speed < 0.7 ||
      simulationTime - lastImpact < 0.033
    ) {
      return;
    }

    lastImpact = simulationTime;

    impacts.push(
      simulationTime,
      Math.min(1, speed / 6),
    );
  };

  a.addEventListener("collide", recordImpact);
  b.addEventListener("collide", recordImpact);

  const interval =
    frequency / DICE_PHYSICS.sampleRate;

  const maxSteps =
    DICE_PHYSICS.maximumSeconds * frequency;

  let resting = false;

  pushBody(frames, a);
  pushBody(frames, b);

  for (let step = 1; step <= maxSteps; step++) {
    simulationTime = step / frequency;

    world.step(1 / frequency);

    if (step % interval !== 0) continue;

    pushBody(frames, a);
    pushBody(frames, b);

    const sleeping =
      a.sleepState === CANNON.Body.SLEEPING &&
      b.sleepState === CANNON.Body.SLEEPING;

    if (sleeping && simulationTime > 0.9) {
      resting = true;

      break;
    }
  }

  if (!resting) return null;

  const topA = topFace(a);
  const topB = topFace(b);

  if (
    topA.alignment < 0.997 ||
    topB.alignment < 0.997
  ) {
    return null;
  }

  if (
    Math.abs(a.position.y - DICE_PHYSICS.half) > 0.06 ||
    Math.abs(b.position.y - DICE_PHYSICS.half) > 0.06
  ) {
    return null;
  }

  const frameCount =
    frames.length / DICE_PHYSICS.stride;

  return {
    ok: true,

    id: request.id,

    frames: new Float32Array(frames),
    impacts: new Float32Array(impacts),

    frameCount,

    sampleRate: DICE_PHYSICS.sampleRate,

    duration:
      (frameCount - 1) /
      DICE_PHYSICS.sampleRate,

    markings: [
      markingRotation(
        request.dice[0],
        topA.face,
      ),
      markingRotation(
        request.dice[1],
        topB.face,
      ),
    ],
  };
}

export function simulateDice(
  request: DicePhysicsRequest,
): DicePhysicsSuccess {
  for (
    let attempt = 0;
    attempt < DICE_PHYSICS.attempts;
    attempt++
  ) {
    const result = attemptSimulation(
      request,
      attempt,
    );

    if (result) return result;
  }

  throw new Error(
    "Не удалось получить устойчивую физическую траекторию",
  );
}
