"use client";

import {
  useEffect,
  useMemo,
  useRef,
} from "react";

import { useFrame } from "@react-three/fiber";

import { RoundedBox } from "@react-three/drei";

import * as THREE from "three";

import type {
  SlotCell,
  SlotLineWin,
  SlotsResult,
} from "@orbit/shared";

import {
  cellPosition,
  reelX,
} from "./slotGeometry";

import {
  isSlotSuspense,
  type SlotMotionPlan,
} from "./slotMotion";

import { serverClock } from "@/lib/network/clock";

import {
  seededRandom,
  hashString,
} from "@/lib/graphics/procedural";

const LINE_COLORS = [
  "#67F6FF",
  "#FFDA73",
  "#FF75D8",
  "#91FFB7",
  "#B08BFF",
  "#F8A664",
  "#82ABFF",
  "#FF7989",
  "#83FFE0",
  "#E1AEFF",
];

function WinLaser({
  win,
}: {
  win: SlotLineWin;
}) {
  const color = LINE_COLORS[win.line]!;

  const geometry = useMemo(() => {
    const points = win.cells.map((cell) => {
      const [x, y] = cellPosition(
        cell.reel,
        cell.row,
      );

      return new THREE.Vector3(x, y, 0.31);
    });

    // Ломаная проходит через центры всех выигравших
    // ячеек без сглаживания, уводящего линию в сторону.
    const curve = new THREE.CurvePath<THREE.Vector3>();

    for (let i = 1; i < points.length; i++) {
      curve.add(
        new THREE.LineCurve3(
          points[i - 1]!,
          points[i]!,
        ),
      );
    }

    const segments = Math.max(
      8,
      (points.length - 1) * 12,
    );

    return new THREE.TubeGeometry(
      curve,
      segments,
      0.018,
      8,
      false,
    );
  }, [win]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  const material = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(({ clock }) => {
    if (!material.current) return;

    const pulse = 2.1 + Math.sin(
      clock.elapsedTime * 7 +
        win.line * 0.32,
    ) * 0.55;

    material.current.color
      .set(color)
      .multiplyScalar(pulse);
  });

  return (
    <mesh
      geometry={geometry}
      renderOrder={8}
    >
      <meshBasicMaterial
        ref={material}
        color={color}
        toneMapped={false}
        transparent
        opacity={0.93}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </mesh>
  );
}

function WinningCell({
  cell,
  gold,
}: {
  cell: SlotCell;
  gold: boolean;
}) {
  const color = gold ? "#FFC753" : "#63F2FF";

  const [x, y] = cellPosition(
    cell.reel,
    cell.row,
  );

  const material = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(({ clock }) => {
    if (!material.current) return;

    material.current.opacity =
      0.09 +
      Math.sin(
        clock.elapsedTime * 5.2 +
        cell.reel * 0.27,
      ) * 0.035;
  });

  return (
    <group position={[x, y, 0.275]}>
      <RoundedBox
        args={[1.45, 0.88, 0.016]}
        radius={0.008}
        smoothness={2}
        renderOrder={6}
      >
        <meshBasicMaterial
          ref={material}
          color={color}
          transparent
          opacity={0.11}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </RoundedBox>

      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[0, 0.438 * side, 0.018]}
        >
          <boxGeometry args={[1.31, 0.016, 0.012]} />

          <meshBasicMaterial
            color={new THREE.Color(color).multiplyScalar(2.2)}
            toneMapped={false}
            transparent
            opacity={0.82}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

interface GoldFountainProps {
  startsAt: number;
  seed: string;
  count?: number;
}

function GoldFountain({
  startsAt,
  seed,
  count = 260,
}: GoldFountainProps) {
  const mesh = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(
    () => new THREE.Object3D(),
    [],
  );

  const particles = useMemo(() => {
    const random = seededRandom(hashString(seed));

    return Array.from({ length: count }, () => ({
      x: (random() - 0.5) * 5.8,

      vx: (random() - 0.5) * 4.3,

      vy: 4.7 + random() * 5.3,

      vz: 0.2 + random() * 1.45,

      delay: random() * 0.68,

      size: 0.028 + random() * 0.053,

      spin: 2 + random() * 10,

      phase: random() * Math.PI * 2,
    }));
  }, [count, seed]);

  useFrame(() => {
    const object = mesh.current;

    if (!object) return;

    const age =
      (serverClock.now() - startsAt) / 1000;

    if (age < 0 || age > 3.5) {
      object.visible = false;
      return;
    }

    object.visible = true;

    for (let index = 0; index < particles.length; index++) {
      const particle = particles[index]!;

      const t = age - particle.delay;

      if (t < 0 || t > 2.7) {
        dummy.scale.setScalar(0);
      } else {
        const fade = Math.max(
          0,
          1 - t / 2.7,
        );

        dummy.position.set(
          particle.x + particle.vx * t,
          -1.75 +
            particle.vy * t -
            5.9 * t * t,
          0.4 + particle.vz * t,
        );

        dummy.rotation.set(
          particle.phase + t * particle.spin,
          t * particle.spin * 0.67,
          t * particle.spin * 0.41,
        );

        const size = particle.size * fade;

        dummy.scale.set(
          size * 0.7,
          size * 1.5,
          size * 0.36,
        );
      }

      dummy.updateMatrix();

      object.setMatrixAt(index, dummy.matrix);
    }

    object.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, count]}
      frustumCulled={false}
      renderOrder={10}
    >
      <octahedronGeometry args={[1, 0]} />

      <meshStandardMaterial
        color="#FFE495"
        emissive="#FFB32E"
        emissiveIntensity={2.1}
        metalness={0.58}
        roughness={0.28}
        toneMapped={false}
      />
    </instancedMesh>
  );
}

interface SuspenseProps {
  plan: SlotMotionPlan;
  startsAt: number;
}

export function SlotSuspense({
  plan,
  startsAt,
}: SuspenseProps) {
  const light = useRef<THREE.SpotLight>(null);

  const target = useMemo(
    () => new THREE.Object3D(),
    [],
  );

  const sparks = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(
    () => new THREE.Object3D(),
    [],
  );

  const seed = useMemo(() => {
    const random = seededRandom(71621);

    return Array.from({ length: 50 }, () => ({
      x: random() * 2 - 1,
      speed: random() * 0.65 + 0.35,
      offset: random(),
      z: random(),
    }));
  }, []);

  useFrame((_, delta) => {
    const elapsed =
      serverClock.now() - startsAt;

    const active = isSlotSuspense(plan, elapsed);

    if (light.current) {
      light.current.intensity = THREE.MathUtils.damp(
        light.current.intensity,
        active ? 75 : 0,
        8,
        delta,
      );

      const next = plan.stopTimes.findIndex(
        (time) => elapsed < time,
      );

      const x = reelX(Math.max(0, next));

      light.current.position.x =
        THREE.MathUtils.damp(
          light.current.position.x,
          x,
          8,
          delta,
        );

      target.position.set(x, 0, 0);
      target.updateMatrixWorld();
    }

    if (!sparks.current) return;

    sparks.current.visible = active;

    if (!active) return;

    for (let index = 0; index < seed.length; index++) {
      const item = seed[index]!;

      const t =
        (elapsed * 0.001 * item.speed +
          item.offset) % 1;

      dummy.position.set(
        target.position.x + item.x * 0.86,
        -1.45 + t * 3.2,
        0.44 + item.z * 0.38,
      );

      const size =
        Math.sin(t * Math.PI) * 0.021;

      dummy.scale.set(
        size,
        size * 2.5,
        size,
      );

      dummy.updateMatrix();

      sparks.current.setMatrixAt(index, dummy.matrix);
    }

    sparks.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <primitive object={target} />

      <spotLight
        ref={light}
        target={target}
        color="#FFD26C"
        position={[2, 4.3, 4.5]}
        angle={0.33}
        penumbra={0.72}
        distance={12}
        intensity={0}
      />

      <instancedMesh
        ref={sparks}
        args={[undefined, undefined, 50]}
        frustumCulled={false}
      >
        <octahedronGeometry args={[1, 0]} />

        <meshBasicMaterial
          color={new THREE.Color("#FFD479").multiplyScalar(2.6)}
          toneMapped={false}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>
    </>
  );
}

export function SlotWinEffects({
  result,
  startsAt,
  betId,
  reducedEffects,
}: {
  result: SlotsResult;
  startsAt: number;
  betId: string;
  reducedEffects: boolean;
}) {
  const cells = useMemo(() => {
    const unique = new Map<
      string,
      { cell: SlotCell; gold: boolean }
    >();

    for (const line of result.lines) {
      for (const cell of line.cells) {
        unique.set(
          `${cell.reel}:${cell.row}`,
          { cell, gold: false },
        );
      }
    }

    if (result.scatter.payout > 0) {
      for (const cell of result.scatter.cells) {
        unique.set(
          `${cell.reel}:${cell.row}`,
          { cell, gold: true },
        );
      }
    }

    return Array.from(unique.values());
  }, [result]);

  const bigWin = result.multiplier >= 100_000;

  return (
    <group>
      {cells.map(({ cell, gold }) => (
        <WinningCell
          key={`${cell.reel}:${cell.row}`}
          cell={cell}
          gold={gold}
        />
      ))}

      {result.lines.map((line) => (
        <WinLaser
          key={line.line}
          win={line}
        />
      ))}

      {bigWin && (
        <GoldFountain
          key={betId}
          seed={betId}
          startsAt={startsAt}
          count={reducedEffects ? 70 : 260}
        />
      )}
    </group>
  );
}
