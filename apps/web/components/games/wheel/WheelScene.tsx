"use client";

import {
  useMemo,
  useRef,
  useState,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import {
  wheelSectors,
  type Risk,
  type WheelSize,
} from "@orbit/shared";

import { serverClock } from "@/lib/network/clock";

import type {
  PresentationJob,
} from "@/lib/presentation/timeline";

import {
  FitCamera,
  GameStudio,
} from "@/components/graphics/GameStudio";

import {
  PresentationGate,
} from "@/components/graphics/PresentationGate";

import {
  ParticleBurst,
} from "@/components/graphics/ParticleBurst";

import { ReactorDrum } from "./ReactorDrum";

import {
  MechanicalFlapper,
  type FlapperSignal,
} from "./MechanicalFlapper";

import {
  createWheelMotion,
  crossingsBetween,
  normalizeAngle,
  sampleWheel,
  type WheelMotion,
  type WheelPose,
} from "./motion";

interface WheelSceneProps {
  size: WheelSize;
  risk: Risk;
  job?: PresentationJob;
  lastSector: number | null;
}

export function WheelScene({
  size,
  risk,
  job,
  lastSector,
}: WheelSceneProps) {
  const rotor = useRef<THREE.Group>(null!);

  const spotlight = useRef<THREE.SpotLight>(null!);

  const motion = useRef<WheelMotion | null>(null);

  const activeId = useRef<string | null>(null);

  const previousAngle = useRef<number | null>(null);

  const previousTime = useRef(0);

  const pose = useRef<WheelPose>({
    angle: 0,
    speed: 0,
    progress: 0,
  });

  const signal = useRef<FlapperSignal>({
    crossings: 0,
    speed: 0,
    audible: false,
  });

  const [arrived, setArrived] =
    useState<string | null>(null);

  const arrivalRef = useRef<string | null>(null);

  const sectors = useMemo(
    () => wheelSectors(size, risk),
    [size, risk],
  );

  const result =
    job?.bet.result?.game === "WHEEL"
      ? job.bet.result
      : null;

  const winning = Boolean(
    job && job.bet.payout > job.bet.stake,
  );

  const initialAngle =
    lastSector === null
      ? 0
      : Math.PI / 2 -
        (sectors[lastSector]?.centerAngle ?? 0);

  const angle = useRef(initialAngle);

  useFrame(() => {
    const now = serverClock.now();

    if (!job || !result) {
      activeId.current = null;
      motion.current = null;
      previousAngle.current = null;

      signal.current.crossings = 0;
      signal.current.speed = 0;

      rotor.current.rotation.z = angle.current;

      spotlight.current.intensity =
        lastSector !== null ? 14 : 5;

      return;
    }

    const target = sectors[result.sector];

    if (!target) return;

    if (activeId.current !== job.id) {
      activeId.current = job.id;

      motion.current = createWheelMotion(
        angle.current,
        target,
        job.startsAt,
        job.endsAt,
      );

      previousAngle.current = null;
      previousTime.current = now;

      arrivalRef.current = null;
    }

    if (!motion.current) return;

    sampleWheel(motion.current, now, pose.current);

    const current = pose.current;

    if (
      previousAngle.current !== null &&
      now - previousTime.current < 130
    ) {
      signal.current.crossings = crossingsBetween(
        previousAngle.current,
        current.angle,
        sectors,
      );

      signal.current.audible = true;
    } else {
      signal.current.crossings = 0;
      signal.current.audible = false;
    }

    signal.current.speed = current.speed;

    previousTime.current = now;
    previousAngle.current = current.angle;

    angle.current = normalizeAngle(current.angle);

    rotor.current.rotation.z = current.angle;

    spotlight.current.intensity =
      5 +
      Math.max(0, current.progress - 0.88) *
        190;

    if (
      current.progress >= 1 &&
      arrivalRef.current !== job.id
    ) {
      arrivalRef.current = job.id;

      setArrived(job.id);
    }
  }, -2);

  const highlighted = job
    ? arrived === job.id && result
      ? result.sector
      : null
    : lastSector;

  return (
    <>
      <FitCamera
        width={9.1}
        height={9.35}
        padding={1.05}
      />

      <GameStudio accent="#8b78ff" warm />

      <mesh
        rotation={[Math.PI / 2, 0, 0]}
        position={[0, 0, -0.58]}
      >
        <cylinderGeometry
          args={[3.86, 3.92, 0.56, 128]}
        />

        <meshPhysicalMaterial
          color="#101a2a"
          metalness={0.94}
          roughness={0.28}
          clearcoat={1}
        />
      </mesh>

      <mesh position={[0, 0, -0.28]}>
        <torusGeometry args={[3.74, 0.068, 12, 160]} />

        <meshStandardMaterial
          color="#6775ff"
          emissive="#5262ff"
          emissiveIntensity={2.5}
        />
      </mesh>

      <group ref={rotor}>
        <ReactorDrum
          sectors={sectors}
          highlighted={highlighted}
        />
      </group>

      <MechanicalFlapper signal={signal} />

      <spotLight
        ref={spotlight}
        position={[0, 5, 5]}
        color="#ffe3aa"
        angle={0.52}
        penumbra={0.7}
        distance={12}
        intensity={5}
      />

      {job && (
        <PresentationGate key={job.id} job={job} />
      )}

      {job && winning && (
        <ParticleBurst
          startsAt={job.endsAt - 25}
          position={[0, 2.7, 0.7]}
          duration={1400}
          count={100}
          energy={4.6}
          gravity={7.8}
          confetti
          upward
          colors={[
            "#ffcb71",
            "#46f2ad",
            "#55e8ff",
            "#ffffff",
          ]}
        />
      )}
    </>
  );
}
