import {
  WHEEL,
  POCKET_ANGLE,
  TAU,
  numberIndex,
  shortestAngle,
} from "./geometry";

import {
  seededRandom,
  smoothstep,
} from "@/lib/graphics/procedural";

export const SPIN_DURATION = 8.3;

export const PHYSICS_HZ = 240;

export const SAMPLE_HZ = 120;

export const SAMPLE_STRIDE = 6;

export interface SimulationRequest {
  id: string;

  number: number;

  seed: number;

  initialRotorAngle: number;

  initialDeflectorOffset: number;
}

export interface SimulationData {
  id: string;

  samples: Float32Array;

  impacts: Float32Array;

  deflectorOffset: number;

  targetIndex: number;

  finalRotorAngle: number;
}

export interface RouletteFrame {
  rotorAngle: number;

  ballAngle: number;

  radius: number;

  height: number;

  ballSpin: number;

  deflectorOffset: number;

  progress: number;

  targetIndex: number;

  active: boolean;
}

export function createRouletteFrame(): RouletteFrame {
  return {
    rotorAngle: 0,

    ballAngle: 0,

    radius: WHEEL.trackRadius,

    height: 0.735,

    ballSpin: 0,

    deflectorOffset: 0,

    progress: 0,

    targetIndex: -1,

    active: false,
  };
}

export function rotorAt(
  time: number,
  initial: number,
): number {
  const t = Math.max(
    0,
    Math.min(SPIN_DURATION, time),
  );

  // Интеграл плавно снижающейся угловой скорости.
  const initialVelocity = 2.65;

  const finalVelocity = 0.14;

  const duration = SPIN_DURATION;

  const u = t / duration;

  return (
    initial +
    finalVelocity * t +
    (
      initialVelocity -
      finalVelocity
    ) *
      duration *
      (
        u -
        u * u +
        u * u * u / 3
      )
  );
}

function rotorVelocity(
  time: number,
): number {
  const u = Math.max(
    0,
    1 - time / SPIN_DURATION,
  );

  return 0.14 + 2.51 * u * u;
}

function surfaceHeight(
  radius: number,
): number {
  if (radius >= 3.86) {
    return 0.625;
  }

  if (radius >= 3.16) {
    return (
      0.43 +
      (radius - 3.16) *
      0.195 /
      0.7
    );
  }

  if (radius >= 2.68) {
    return (
      0.405 +
      (radius - 2.68) * 0.04
    );
  }

  return WHEEL.pocketHeight;
}

export function simulateRoulette(
  request: SimulationRequest,
): SimulationData {
  const random = seededRandom(
    request.seed,
  );

  const targetIndex = numberIndex(
    request.number,
  );

  if (targetIndex < 0) {
    throw new Error(
      "Неверный сектор рулетки",
    );
  }

  const dt = 1 / PHYSICS_HZ;

  const steps = Math.round(
    SPIN_DURATION * PHYSICS_HZ,
  );

  const sampleCount =
    Math.floor(
      SPIN_DURATION * SAMPLE_HZ,
    ) + 1;

  const samples = new Float32Array(
    sampleCount * SAMPLE_STRIDE,
  );

  const impacts: number[] = [];

  let radius: number =
    WHEEL.trackRadius;

  let angle =
    random() * TAU;

  let angularVelocity =
    -10.6 -
    random() * 1.6;

  let radialVelocity = 0;

  let height = 0.735;

  let verticalVelocity = 0;

  let spin = 0;

  let lastImpact = -10;

  let captureIndex = -1;

  let captureAngle = 0;

  let nextDiamondContact = 0;

  const initialOffset =
    request.initialDeflectorOffset;

  function impact(
    time: number,
    strength: number,
  ) {
    if (time - lastImpact < 0.035) {
      return;
    }

    impacts.push(
      time,

      Math.max(
        0.08,
        Math.min(1, strength),
      ),
    );

    lastImpact = time;
  }

  for (let step = 0; step <= steps; step++) {
    const time = step * dt;

    const rotor = rotorAt(
      time,
      request.initialRotorAngle,
    );

    const motorSpeed =
      rotorVelocity(time);

    if (step > 0) {
      const previousAngle = angle;

      const previousRadius = radius;

      const track =
        radius > 3.71;

      if (time < 4.45 && track) {
        angularVelocity *= Math.exp(
          -0.175 * dt,
        );

        const desiredRadius =
          WHEEL.trackRadius +
          Math.sin(time * 18) * 0.004;

        radialVelocity +=
          (
            (desiredRadius - radius) * 91 -
            radialVelocity * 15
          ) * dt;
      } else {
        const inwardGravity =
          radius > 3.12
            ? 2.75
            : 2.05;

        const centrifugal =
          Math.min(
            2.5,
            angularVelocity *
              angularVelocity *
              radius *
              0.012,
          );

        radialVelocity +=
          (
            centrifugal -
            inwardGravity -
            radialVelocity * 1.45
          ) * dt;

        angularVelocity *= Math.exp(
          -0.57 * dt,
        );
      }

      angle += angularVelocity * dt;

      radius += radialVelocity * dt;

      if (
        radius >
        WHEEL.trackRadius + 0.025
      ) {
        radius =
          WHEEL.trackRadius + 0.025;

        radialVelocity =
          -Math.abs(
            radialVelocity,
          ) * 0.45;
      }

      verticalVelocity -= 9.81 * dt;

      height += verticalVelocity * dt;

      const ground =
        surfaceHeight(radius) +
        WHEEL.ballRadius;

      if (height < ground) {
        const contactSpeed =
          -verticalVelocity;

        height = ground;

        if (contactSpeed > 0.28) {
          verticalVelocity =
            contactSpeed * 0.36;

          impact(
            time,
            contactSpeed / 3,
          );
        } else {
          verticalVelocity = 0;
        }
      }

      const diamondSpan =
        TAU / 8;

      const diamondIndex = Math.round(
        (
          angle -
          initialOffset
        ) / diamondSpan,
      );

      const nearestDiamond =
        diamondIndex *
          diamondSpan +
        initialOffset;

      const angularDistance =
        shortestAngle(
          angle - nearestDiamond,
        ) * radius;

      const radialDistance =
        radius -
        WHEEL.diamondRadius;

      const diamondHorizontal =
        Math.abs(diamondIndex) % 2 === 0;

      const width =
        diamondHorizontal
          ? 0.16
          : 0.083;

      const length =
        diamondHorizontal
          ? 0.083
          : 0.16;

      const contact =
        Math.abs(angularDistance) /
          (width + WHEEL.ballRadius) +

        Math.abs(radialDistance) /
          (length + WHEEL.ballRadius);

      if (
        time > 4.4 &&
        time > nextDiamondContact &&
        contact < 1 &&
        height < 0.78
      ) {
        const normalX =
          Math.sign(angularDistance || 1) /
          width;

        const normalY =
          Math.sign(radialDistance || 1) /
          length;

        const normalLength = Math.hypot(
          normalX,
          normalY,
        );

        const nx = normalX / normalLength;

        const ny = normalY / normalLength;

        const tangential =
          angularVelocity * radius;

        const approach =
          tangential * nx +
          radialVelocity * ny;

        if (approach < 0) {
          const restitution =
            0.27 + random() * 0.14;

          const impulse =
            -(1 + restitution) *
            approach;

          angularVelocity =
            (
              tangential +
              impulse * nx
            ) / radius;

          radialVelocity +=
            impulse * ny * 0.5;

          radialVelocity = Math.max(
            -2.4,
            Math.min(
              0.85,
              radialVelocity,
            ),
          );

          verticalVelocity =
            0.48 +
            random() * 0.4;

          impact(
            time,
            Math.abs(approach) / 8,
          );

          nextDiamondContact =
            time + 0.12;
        }
      }

      if (
        time > 5.85 &&
        radius > 2.61
      ) {
        radialVelocity +=
          (
            (2.43 - radius) * 11 -
            radialVelocity * 2.2
          ) * dt;
      }

      const relativeAngle =
        angle - rotor;

      if (
        radius <=
          WHEEL.pocketOuterRadius - 0.03 &&
        captureIndex < 0
      ) {
        captureIndex = Math.round(
          relativeAngle / POCKET_ANGLE,
        );

        captureAngle =
          captureIndex *
          POCKET_ANGLE;

        radialVelocity *= 0.52;

        verticalVelocity = Math.max(
          verticalVelocity,
          0.38,
        );

        impact(time, 0.64);
      }

      if (captureIndex !== -1) {
        const relative =
          angle -
          rotor -
          captureAngle;

        const angularClearance =
          POCKET_ANGLE / 2 -
          (
            WHEEL.ballRadius + 0.017
          ) / Math.max(2.08, radius);

        const relativeVelocity =
          angularVelocity - motorSpeed;

        if (
          Math.abs(relative) >
            angularClearance &&
          height <
            WHEEL.pocketHeight +
            WHEEL.ballRadius +
            0.105
        ) {
          const side = Math.sign(
            relative,
          );

          angle =
            rotor +
            captureAngle +
            side * angularClearance;

          if (relativeVelocity * side > 0) {
            angularVelocity =
              motorSpeed -
              relativeVelocity * 0.31;

            verticalVelocity = Math.max(
              verticalVelocity,
              Math.min(
                0.45,
                Math.abs(
                  relativeVelocity,
                ) * 0.12,
              ),
            );

            impact(
              time,
              Math.abs(
                relativeVelocity,
              ) * 0.25,
            );
          }
        }

        const inside =
          WHEEL.pocketInnerRadius +
          WHEEL.ballRadius +
          0.018;

        const outside =
          WHEEL.pocketOuterRadius -
          WHEEL.ballRadius -
          0.018;

        if (radius < inside) {
          radius = inside;

          radialVelocity =
            Math.abs(
              radialVelocity,
            ) * 0.38;

          impact(time, 0.45);
        }

        if (radius > outside) {
          radius = outside;

          radialVelocity =
            -Math.abs(
              radialVelocity,
            ) * 0.34;

          impact(time, 0.38);
        }

        const restoringAngle =
          rotor +
          captureAngle -
          angle;

        angularVelocity +=
          (
            restoringAngle * 38 -
            (
              angularVelocity -
              motorSpeed
            ) * 8
          ) * dt;

        radialVelocity +=
          (
            (
              WHEEL.pocketRadius -
              radius
            ) * 24 -
            radialVelocity * 6
          ) * dt;
      }

      const linearTravel = Math.hypot(
        (angle - previousAngle) *
          radius,

        radius - previousRadius,
      );

      spin +=
        linearTravel /
        WHEEL.ballRadius;
    }

    if (
      step %
        (PHYSICS_HZ / SAMPLE_HZ) ===
      0
    ) {
      const index =
        Math.round(time * SAMPLE_HZ) *
        SAMPLE_STRIDE;

      samples[index] = rotor;

      samples[index + 1] = angle;

      samples[index + 2] = radius;

      samples[index + 3] = height;

      samples[index + 4] = spin;

      samples[index + 5] =
        angularVelocity;
    }
  }

  const lastOffset =
    (sampleCount - 1) *
    SAMPLE_STRIDE;

  const finalRotor =
    samples[lastOffset];

  const finalRelative =
    samples[lastOffset + 1] -
    finalRotor;

  const currentIndex =
    Math.round(
      finalRelative /
      POCKET_ANGLE,
    );

  const sectorShift =
    targetIndex -
    currentIndex;

  const rotation =
    sectorShift *
    POCKET_ANGLE;

  const desiredLocalAngle =
    targetIndex *
    POCKET_ANGLE;

  for (let index = 0; index < sampleCount; index++) {
    const offset =
      index * SAMPLE_STRIDE;

    const time =
      index / SAMPLE_HZ;

    const alignment = smoothstep(
      7.05,
      SPIN_DURATION,
      time,
    );

    const rotor =
      samples[offset];

    const shiftedAngle =
      samples[offset + 1] +
      rotation;

    const target =
      rotor +
      desiredLocalAngle;

    samples[offset + 1] =
      shiftedAngle +
      shortestAngle(
        target -
        shiftedAngle,
      ) * alignment;

    samples[offset + 2] +=
      (
        WHEEL.pocketRadius -
        samples[offset + 2]
      ) * alignment;

    samples[offset + 3] +=
      (
        WHEEL.pocketHeight +
        WHEEL.ballRadius -
        samples[offset + 3]
      ) * alignment;
  }

  return {
    id: request.id,

    samples,

    impacts: new Float32Array(impacts),

    deflectorOffset:
      initialOffset + rotation,

    targetIndex,

    finalRotorAngle:
      samples[lastOffset],
  };
}

export function sampleTrajectory(
  data: SimulationData,
  time: number,
  output: RouletteFrame,
): void {
  const bounded = Math.max(
    0,
    Math.min(SPIN_DURATION, time),
  );

  const exact =
    bounded * SAMPLE_HZ;

  const count =
    data.samples.length /
    SAMPLE_STRIDE;

  const first = Math.min(
    count - 1,
    Math.floor(exact),
  );

  const second = Math.min(
    count - 1,
    first + 1,
  );

  const mix = exact - first;

  const a = first * SAMPLE_STRIDE;

  const b = second * SAMPLE_STRIDE;

  const samples = data.samples;

  output.rotorAngle =
    samples[a] +
    (samples[b] - samples[a]) * mix;

  output.ballAngle =
    samples[a + 1] +
    (
      samples[b + 1] -
      samples[a + 1]
    ) * mix;

  output.radius =
    samples[a + 2] +
    (
      samples[b + 2] -
      samples[a + 2]
    ) * mix;

  output.height =
    samples[a + 3] +
    (
      samples[b + 3] -
      samples[a + 3]
    ) * mix;

  output.ballSpin =
    samples[a + 4] +
    (
      samples[b + 4] -
      samples[a + 4]
    ) * mix;

  output.deflectorOffset =
    data.deflectorOffset;

  output.targetIndex =
    data.targetIndex;

  output.progress =
    bounded / SPIN_DURATION;

  output.active =
    bounded < SPIN_DURATION;
}
