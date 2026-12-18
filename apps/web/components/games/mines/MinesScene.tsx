"use client";

import {
  useEffect,
  useMemo,
  useRef,
  type MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";

import { RoundedBox } from "@react-three/drei";

import type {
  MinesResult,
} from "@orbit/shared";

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

import {
  VaultCell,
  createVaultGeometry,
  type VaultContent,
} from "./VaultCell";

import { MineExplosion } from "./MineExplosion";

interface MinesSceneProps {
  opened: number[];
  openedAt: ReadonlyMap<number, number>;

  result: MinesResult | null;

  job?: PresentationJob;

  interactive: boolean;

  impact: MutableRefObject<number>;

  onReveal: (cell: number) => void;
}

export function MinesScene({
  opened,
  openedAt,
  result,
  job,
  interactive,
  impact,
  onReveal,
}: MinesSceneProps) {
  const geometry = useMemo(
    createVaultGeometry,
    [],
  );

  const shake = useRef(0);

  const lastShake = useRef({
    x: 0,
    y: 0,
    z: 0,
  });

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useEffect(() => {
    if (!job) {
      impact.current = 0;
      shake.current = 0;
    }
  }, [impact, job]);

  const cells = useMemo(() => {
    const safeOpened = new Set(opened);
    const positions = new Set(result?.positions ?? []);

    const explosion = result?.explodedCell ?? null;

    const terminal = result !== null;

    const revealOrder = Array.from(
      { length: 25 },
      (_, index) => index,
    )
      .filter(
        (cell) =>
          !safeOpened.has(cell) &&
          cell !== explosion,
      )
      .sort((a, b) => {
        const origin = explosion ?? 12;

        const distance = (cell: number) =>
          Math.hypot(
            cell % 5 - origin % 5,
            Math.floor(cell / 5) -
              Math.floor(origin / 5),
          );

        return distance(a) - distance(b) || a - b;
      });

    return Array.from({ length: 25 }, (_, index) => {
      const openedByPlayer = safeOpened.has(index);

      const exploded =
        explosion !== null && explosion === index;

      let content: VaultContent = "CLOSED";

      let revealAt = 0;

      if (openedByPlayer) {
        content = "EMERALD";

        revealAt = openedAt.get(index) ?? 0;
      } else if (terminal) {
        content = positions.has(index)
          ? "MINE"
          : "EMERALD";

        const orderIndex = Math.max(
          0,
          revealOrder.indexOf(index),
        );

        if (job) {
          if (exploded) {
            revealAt = job.startsAt;
          } else if (explosion !== null) {
            revealAt =
              job.startsAt + 560 + orderIndex * 49;
          } else {
            revealAt =
              job.startsAt + 60 + orderIndex * 18;
          }
        }
      }

      return {
        index,
        content,
        revealAt,

        exploded,

        muted:
          terminal &&
          !openedByPlayer &&
          !exploded,
      };
    });
  }, [opened, openedAt, result, job]);

  useFrame(({ camera, clock }) => {
    const previous = lastShake.current;

    camera.position.x -= previous.x;
    camera.position.y -= previous.y;
    camera.position.z -= previous.z;

    const t = clock.elapsedTime;
    const amplitude = shake.current;

    previous.x = Math.sin(t * 109) * amplitude;
    previous.y = Math.sin(t * 131) * amplitude * 0.63;
    previous.z = Math.cos(t * 93) * amplitude * 0.54;

    camera.position.x += previous.x;
    camera.position.y += previous.y;
    camera.position.z += previous.z;
  }, -1);

  return (
    <>
      <FitCamera
        width={6.8}
        height={6.5}
        elevation={1.04}
        padding={1.15}
      />

      <GameStudio accent="#46f2ad" />

      <RoundedBox
        args={[6.17, 0.34, 6.17]}
        radius={0.23}
        smoothness={6}
        position={[0, -0.36, 0]}
      >
        <meshPhysicalMaterial
          color="#101d2d"
          metalness={0.91}
          roughness={0.22}
          clearcoat={1}
        />
      </RoundedBox>

      <RoundedBox
        args={[5.92, 0.08, 5.92]}
        radius={0.038}
        smoothness={4}
        position={[0, -0.186, 0]}
      >
        <meshStandardMaterial
          color="#0e2730"
          emissive="#15a6ba"
          emissiveIntensity={0.35}
          roughness={0.28}
          metalness={0.68}
        />
      </RoundedBox>

      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 2.94, -0.1, 0]}>
            <boxGeometry args={[0.035, 0.045, 5.54]} />

            <meshStandardMaterial
              color="#55e8ff"
              emissive="#34d9ff"
              emissiveIntensity={2.5}
            />
          </mesh>

          <mesh position={[0, -0.1, side * 2.94]}>
            <boxGeometry args={[5.54, 0.045, 0.035]} />

            <meshStandardMaterial
              color="#55e8ff"
              emissive="#34d9ff"
              emissiveIntensity={2.5}
            />
          </mesh>
        </group>
      ))}

      {cells.map((cell) => (
        <VaultCell
          key={cell.index}
          {...cell}
          geometry={geometry}
          interactive={
            interactive &&
            cell.content === "CLOSED"
          }
          onReveal={onReveal}
        />
      ))}

      {job &&
        result &&
        result.explodedCell !== null && (
          <MineExplosion
            key={job.id}
            cell={result.explodedCell}
            startsAt={job.startsAt}
            impact={impact}
            shake={shake}
          />
        )}

      {job && (
        <PresentationGate
          key={job.id}
          job={job}
        />
      )}
    </>
  );
}
