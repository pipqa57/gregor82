import * as CANNON from "cannon-es";

import { WHEEL } from "@/shared/fair";

import {
  captureFrame,
  type Trajectory
} from "./trajectory";

const TAU = Math.PI * 2;
const SECTOR = TAU / 37;

const DT = 1 / 120;

export const BALL_RADIUS = 0.064;

export const ROULETTE = {
  outerRadius: 2.55,
  innerRadius: 1.32,
  dividerEnd: 1.91,
  pocketRadius: 1.65,
  deflectorRadius: 2.15
};

export interface RouletteSimulation extends Trajectory {
  offset: number;
  finalSector: number;
  duration: number;
  impacts: number[];
}

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function mod(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor;
}

function addBox(
  world: CANNON.World,
  angle: number,
  radius: number,
  height: number,
  halfX: number,
  halfY: number,
  halfZ: number,
  additionalRotation = 0
) {
  const body = new CANNON.Body({
    mass: 0,

    shape: new CANNON.Box(
      new CANNON.Vec3(
        halfX,
        halfY,
        halfZ
      )
    ),

    position: new CANNON.Vec3(
      Math.cos(angle) * radius,
      height,
      -Math.sin(angle) * radius
    )
  });

  body.quaternion.setFromEuler(
    0,
    angle + additionalRotation,
    0
  );

  world.addBody(body);
}

function buildWorld() {
  const world = new CANNON.World({
    gravity: new CANNON.Vec3(0, -15, 0),
    allowSleep: true
  });

  const solver = new CANNON.GSSolver();

  solver.iterations = 18;
  solver.tolerance = 0.000001;

  world.solver = solver;

  world.defaultContactMaterial.friction = 0.16;
  world.defaultContactMaterial.restitution = 0.33;

  const floor = new CANNON.Body({
    mass: 0,
    shape: new CANNON.Plane()
  });

  floor.quaternion.setFromEuler(
    -Math.PI / 2,
    0,
    0
  );

  world.addBody(floor);

  for (let i = 0; i < 96; i++) {
    const angle = i / 96 * TAU;

    addBox(
      world,
      angle,
      ROULETTE.outerRadius + 0.035,
      0.12,
      0.035,
      0.15,
      0.092
    );

    addBox(
      world,
      angle,
      ROULETTE.innerRadius - 0.035,
      0.10,
      0.035,
      0.12,
      0.05
    );
  }

  const halfLength =
    (ROULETTE.dividerEnd - ROULETTE.innerRadius) / 2;

  for (let i = 0; i < 37; i++) {
    const angle =
      Math.PI / 2 +
      i * SECTOR +
      SECTOR / 2;

    addBox(
      world,
      angle,
      ROULETTE.innerRadius + halfLength,
      0.045,
      halfLength,
      0.045,
      0.012
    );
  }

  for (let i = 0; i < 12; i++) {
    const angle = i / 12 * TAU;

    addBox(
      world,
      angle,
      ROULETTE.deflectorRadius,
      0.038,
      0.055,
      0.038,
      0.055,
      Math.PI / 4
    );
  }

  return world;
}

export function simulateRoulette(
  serverNumber: number
): RouletteSimulation {
  const targetIndex = WHEEL.findIndex(
    n => n === serverNumber
  );

  if (targetIndex === -1) {
    throw new Error("Неизвестный сектор рулетки");
  }

  for (let attempt = 0; attempt < 12; attempt++) {
    const world = buildWorld();

    const startAngle = rand(0, TAU);
    const speed = rand(6.0, 7.5);

    const ball = new CANNON.Body({
      mass: 0.017,

      shape: new CANNON.Sphere(BALL_RADIUS),

      position: new CANNON.Vec3(
        Math.cos(startAngle) * 2.43,
        BALL_RADIUS + 0.008,
        -Math.sin(startAngle) * 2.43
      ),

      linearDamping: 0.12,
      angularDamping: 0.22,

      allowSleep: true,
      sleepSpeedLimit: 0.065,
      sleepTimeLimit: 0.4
    });

    ball.velocity.set(
      Math.sin(startAngle) * speed,
      0,
      Math.cos(startAngle) * speed
    );

    ball.angularVelocity.set(
      ball.velocity.z / BALL_RADIUS,
      0,
      -ball.velocity.x / BALL_RADIUS
    );

    world.addBody(ball);

    const frames = [captureFrame(ball)];
    const impacts: number[] = [];

    let previousVX = ball.velocity.x;
    let previousVZ = ball.velocity.z;

    for (let i = 0; i < 120 * 12; i++) {
      const x = ball.position.x;
      const z = ball.position.z;

      const radius = Math.hypot(x, z);

      const radialX = x / Math.max(0.001, radius);
      const radialZ = z / Math.max(0.001, radius);

      const inwardAcceleration =
        radius > ROULETTE.dividerEnd
          ? 5.5
          : 0.85;

      ball.force.x -=
        radialX * inwardAcceleration * ball.mass;

      ball.force.z -=
        radialZ * inwardAcceleration * ball.mass;

      if (radius < ROULETTE.dividerEnd) {
        ball.linearDamping = 0.86;
        ball.angularDamping = 0.88;
      }

      world.step(DT);

      frames.push(captureFrame(ball));

      const change = Math.hypot(
        previousVX - ball.velocity.x,
        previousVZ - ball.velocity.z
      );

      if (change > 0.75) {
        impacts.push((i + 1) * DT);
      }

      previousVX = ball.velocity.x;
      previousVZ = ball.velocity.z;

      if (
        ball.sleepState === CANNON.Body.SLEEPING &&
        radius < ROULETTE.dividerEnd
      ) {
        break;
      }
    }

    const finalRadius = Math.hypot(
      ball.position.x,
      ball.position.z
    );

    const angle = Math.atan2(
      -ball.position.z,
      ball.position.x
    );

    const physicalIndex = mod(
      Math.round(
        (angle - Math.PI / 2) / SECTOR
      ),
      37
    );

    const valid =
      finalRadius > ROULETTE.innerRadius &&
      finalRadius < ROULETTE.dividerEnd - BALL_RADIUS &&
      ball.velocity.length() < 0.18 &&
      ball.position.y < BALL_RADIUS + 0.1;

    if (!valid) continue;

    const offset =
      (targetIndex - physicalIndex) * SECTOR;

    return {
      frames,
      step: DT,
      duration: (frames.length - 1) * DT,
      offset,
      finalSector: targetIndex,
      impacts
    };
  }

  throw new Error(
    "Шарик не достиг устойчивого положения"
  );
}
