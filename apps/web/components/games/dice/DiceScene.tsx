"use client";

import {
  useMemo,
  useRef,
} from "react";

import { useFrame } from "@react-three/fiber";

import {
  MeshReflectorMaterial,
  RoundedBox,
} from "@react-three/drei";

import * as THREE from "three";

import { sound } from "@/lib/audio/SoundEngine";
import { serverClock } from "@/lib/network/clock";

import type {
  PresentationJob,
} from "@/lib/presentation/timeline";

import {
  GameStudio,
  FitCamera,
} from "@/components/graphics/GameStudio";

import {
  PresentationGate,
} from "@/components/graphics/PresentationGate";

import { usePreferences } from "@/stores/preferences";

import { CrystalDie } from "./CrystalDie";
import { ChanceScale } from "./ChanceScale";

import {
  DICE_PHYSICS,
  type DicePhysicsSuccess,
  type QuaternionTuple,
} from "./protocol";

const IDENTITY: QuaternionTuple = [0, 0, 0, 1];

interface DiceSceneProps {
  job?: PresentationJob;

  simulation: DicePhysicsSuccess | null;

  threshold: number;
  direction: "OVER" | "UNDER";

  publishedSum: number | null;

  publishedDice: [number, number] | null;
}

function readTransform(
  frames: Float32Array,
  a: number,
  b: number,
  alpha: number,
  die: THREE.Group,
  endQuaternion: THREE.Quaternion,
) {
  die.position.set(
    THREE.MathUtils.lerp(
      frames[a],
      frames[b],
      alpha,
    ),

    THREE.MathUtils.lerp(
      frames[a + 1],
      frames[b + 1],
      alpha,
    ),

    THREE.MathUtils.lerp(
      frames[a + 2],
      frames[b + 2],
      alpha,
    ),
  );

  die.quaternion.set(
    frames[a + 3],
    frames[a + 4],
    frames[a + 5],
    frames[a + 6],
  ).normalize();

  endQuaternion.set(
    frames[b + 3],
    frames[b + 4],
    frames[b + 5],
    frames[b + 6],
  ).normalize();

  die.quaternion.slerp(
    endQuaternion,
    alpha,
  );
}

function restingMarkings(face: number): QuaternionTuple {
  const q = new THREE.Quaternion();

  switch (face) {
    case 1:
      return IDENTITY;

    case 6:
      q.setFromAxisAngle(
        new THREE.Vector3(1, 0, 0),
        Math.PI,
      );

      break;

    case 2:
      q.setFromAxisAngle(
        new THREE.Vector3(0, 0, 1),
        Math.PI / 2,
      );

      break;

    case 5:
      q.setFromAxisAngle(
        new THREE.Vector3(0, 0, 1),
        -Math.PI / 2,
      );

      break;

    case 3:
      q.setFromAxisAngle(
        new THREE.Vector3(1, 0, 0),
        -Math.PI / 2,
      );

      break;

    case 4:
      q.setFromAxisAngle(
        new THREE.Vector3(1, 0, 0),
        Math.PI / 2,
      );

      break;

    default:
      return IDENTITY;
  }

  return [q.x, q.y, q.z, q.w];
}

export function DiceScene({
  job,
  simulation,
  threshold,
  direction,
  publishedSum,
  publishedDice,
}: DiceSceneProps) {
  const a = useRef<THREE.Group>(null!);

  const b = useRef<THREE.Group>(null!);

  const tempQuaternion = useMemo(
    () => new THREE.Quaternion(),
    [],
  );

  const reduced = usePreferences(
    (state) => state.reducedEffects,
  );

  const playback = useRef<{
    id: string | null;
    startedAt: number;
    previousTime: number;
    impactIndex: number;
  }>({
    id: null,
    startedAt: 0,
    previousTime: -1,
    impactIndex: 0,
  });

  const idleMarkings = useMemo(
    () => [
      restingMarkings(publishedDice?.[0] ?? 1),
      restingMarkings(publishedDice?.[1] ?? 6),
    ] as const,
    [publishedDice],
  );

  const matching = Boolean(
    simulation &&
    (!job || simulation.id === job.id),
  );

  const markings =
    simulation && matching
      ? simulation.markings
      : idleMarkings;

  useFrame(() => {
    const first = a.current;
    const second = b.current;

    if (!simulation || !matching) {
      first.visible = !job;
      second.visible = !job;

      first.position.set(-0.9, 0.53, 0);
      second.position.set(0.9, 0.53, 0);

      first.quaternion.identity();
      second.quaternion.identity();

      return;
    }

    first.visible = true;
    second.visible = true;

    const now = serverClock.now();

    const state = playback.current;

    if (state.id !== simulation.id) {
      state.id = simulation.id;

      state.startedAt = job?.startsAt ?? now;

      state.previousTime = -1;
      state.impactIndex = 0;
    }

    let progress = 1;

    if (job) {
      const duration = Math.max(
        1,
        job.endsAt - job.startsAt,
      );

      progress = THREE.MathUtils.clamp(
        (now - job.startsAt) / duration,
        0,
        1,
      );
    }

    const time =
      progress * simulation.duration;

    const frame = Math.min(
      simulation.frameCount - 1,
      time * simulation.sampleRate,
    );

    const index = Math.floor(frame);

    const next = Math.min(
      simulation.frameCount - 1,
      index + 1,
    );

    const alpha = frame - index;

    const stride = DICE_PHYSICS.stride;

    const start = index * stride;
    const end = next * stride;

    readTransform(
      simulation.frames,
      start,
      end,
      alpha,
      first,
      tempQuaternion,
    );

    readTransform(
      simulation.frames,
      start + 7,
      end + 7,
      alpha,
      second,
      tempQuaternion,
    );

    const impacts = simulation.impacts;

    while (
      state.impactIndex < impacts.length &&
      impacts[state.impactIndex] <= time
    ) {
      const hitAt = impacts[state.impactIndex];

      const strength =
        impacts[state.impactIndex + 1];

      if (
        job &&
        state.previousTime >= 0 &&
        hitAt > state.previousTime &&
        time - hitAt < 0.095
      ) {
        sound.ballImpact(
          strength,
          (first.position.x + second.position.x) /
            6,
        );
      }

      state.impactIndex += 2;
    }

    state.previousTime = time;
  }, -2);

  return (
    <>
      <FitCamera
        width={7.8}
        height={6.4}
        elevation={0.84}
        targetY={0.46}
        padding={1.13}
      />

      <GameStudio accent="#55e8ff" />

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.005, 0]}
      >
        <planeGeometry args={[7.1, 5.3]} />

        {reduced ? (
          <meshPhysicalMaterial
            color="#111b2b"
            metalness={0.78}
            roughness={0.23}
            clearcoat={1}
          />
        ) : (
          <MeshReflectorMaterial
            color="#101829"
            resolution={512}
            blur={[180, 70]}
            mixBlur={1.5}
            mixStrength={1.35}
            roughness={0.29}
            metalness={0.74}
            mirror={0.38}
            depthScale={0.72}
            minDepthThreshold={0.45}
            maxDepthThreshold={1.45}
          />
        )}
      </mesh>

      <RoundedBox
        args={[7.3, 0.37, 5.55]}
        radius={0.16}
        smoothness={5}
        position={[0, -0.235, 0]}
      >
        <meshPhysicalMaterial
          color="#152137"
          metalness={0.92}
          roughness={0.23}
          clearcoat={1}
        />
      </RoundedBox>

      {[-1, 1].map((side) => (
        <group key={side}>
          <RoundedBox
            args={[0.125, 0.13, 4.32]}
            radius={0.045}
            smoothness={4}
            position={[side * 3.26, 0.035, 0]}
          >
            <meshStandardMaterial
              color="#58749c"
              metalness={0.86}
              roughness={0.24}
            />
          </RoundedBox>

          <mesh
            position={[side * 3.22, 0.108, 0]}
          >
            <boxGeometry args={[0.021, 0.024, 4.15]} />

            <meshStandardMaterial
              color="#55e8ff"
              emissive="#55e8ff"
              emissiveIntensity={2.2}
            />
          </mesh>

          <mesh position={[0, 0.025, side * 2.12]}>
            <boxGeometry args={[6.41, 0.036, 0.032]} />

            <meshStandardMaterial
              color="#818cf8"
              emissive="#737dff"
              emissiveIntensity={1.65}
            />
          </mesh>
        </group>
      ))}

      <group ref={a} position={[-0.9, 0.53, 0]}>
        <CrystalDie
          markings={markings[0]}
          accent="#55efff"
        />
      </group>

      <group ref={b} position={[0.9, 0.53, 0]}>
        <CrystalDie
          markings={markings[1]}
          accent="#af99ff"
        />
      </group>

      <ChanceScale
        threshold={threshold}
        direction={direction}
        result={job ? null : publishedSum}
      />

      {job && (
        <PresentationGate
          key={job.id}
          job={job}
          ready={matching}
        />
      )}
    </>
  );
}
