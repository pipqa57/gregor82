"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";

import * as THREE from "three";

import { MULTIPLIER_SCALE } from "@orbit/shared";

import { serverClock } from "@/lib/network/clock";
import { ProceduralLabel } from "@/components/graphics/ProceduralLabel";

import {
  boardSpacing,
  pinX,
  PLINKO,
} from "./trajectory";

function bucketColor(index: number, rows: number) {
  const distance =
    Math.abs(index - rows / 2) / (rows / 2);

  const violet = new THREE.Color("#7554ff");
  const pink = new THREE.Color("#ee428a");
  const gold = new THREE.Color("#ffb335");

  if (distance < 0.62) {
    return violet.lerp(pink, distance / 0.62);
  }

  return pink.lerp(
    gold,
    (distance - 0.62) / 0.38,
  );
}

interface BucketProps {
  index: number;
  rows: number;
  multiplier: number;
  landings: Float64Array;
}

function Bucket({
  index,
  rows,
  multiplier,
  landings,
}: BucketProps) {
  const group = useRef<THREE.Group>(null!);

  const material =
    useRef<THREE.MeshPhysicalMaterial>(null!);

  const sparks =
    useRef<THREE.InstancedMesh>(null!);

  const dummy = useMemo(
    () => new THREE.Object3D(),
    [],
  );

  const spacing = boardSpacing(rows);

  const color = useMemo(
    () => bucketColor(index, rows),
    [index, rows],
  );

  const label = useMemo(() => {
    const x = multiplier / MULTIPLIER_SCALE;

    return `${
      x >= 100
        ? x.toFixed(0)
        : Number(x.toFixed(2))
    }×`;
  }, [multiplier]);

  useFrame(() => {
    const age = serverClock.now() - landings[index];

    const active =
      landings[index] > 0 &&
      age >= 0 &&
      age < 580;

    const u = active ? age / 580 : 1;

    const impulse = active
      ? Math.sin(u * Math.PI * 3) *
        Math.exp(-4.6 * u)
      : 0;

    group.current.position.y =
      PLINKO.bottom - 0.36 -
      impulse * 0.21;

    material.current.emissiveIntensity =
      0.44 + (active ? 3.7 * (1 - u) ** 3 : 0);

    sparks.current.visible = active;

    if (!active) return;

    for (let i = 0; i < 9; i++) {
      const phase = (i / 9) * Math.PI * 2;

      const spread = 0.12 + (i % 3) * 0.05;

      dummy.position.set(
        Math.cos(phase) * u * spread * 2.5,
        0.2 +
          u * (0.75 + (i % 4) * 0.12) -
          u * u * 0.87,
        0.2 + Math.sin(phase) * spread * u,
      );

      dummy.scale.setScalar(0.045 * (1 - u));

      dummy.updateMatrix();

      sparks.current.setMatrixAt(i, dummy.matrix);
    }

    sparks.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group
      ref={group}
      position={[
        pinX(rows, index, spacing),
        PLINKO.bottom - 0.36,
        0.08,
      ]}
    >
      <RoundedBox
        args={[spacing * 0.92, 0.53, 0.48]}
        radius={Math.min(0.09, spacing * 0.13)}
        smoothness={4}
      >
        <meshPhysicalMaterial
          ref={material}
          color={color}
          emissive={color}
          emissiveIntensity={0.44}
          clearcoat={1}
          metalness={0.36}
          roughness={0.18}
        />
      </RoundedBox>

      <RoundedBox
        args={[spacing * 0.79, 0.31, 0.03]}
        radius={0.014}
        smoothness={2}
        position={[0, 0, 0.245]}
      >
        <meshStandardMaterial
          color="#151226"
          roughness={0.35}
          metalness={0.54}
        />
      </RoundedBox>

      <ProceduralLabel
        text={label}
        width={spacing * 0.85}
        height={Math.min(0.27, spacing * 0.43)}
        position={[0, 0, 0.271]}
        glow={`#${color.getHexString()}`}
      />

      <instancedMesh
        ref={sparks}
        args={[undefined, undefined, 9]}
        visible={false}
        frustumCulled={false}
      >
        <icosahedronGeometry args={[1, 0]} />

        <meshBasicMaterial
          color={color.clone().multiplyScalar(3.6)}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}

export function PlinkoBuckets({
  table,
  landings,
}: {
  table: number[];
  landings: Float64Array;
}) {
  return (
    <>
      {table.map((multiplier, index) => (
        <Bucket
          key={index}
          index={index}
          multiplier={multiplier}
          rows={table.length - 1}
          landings={landings}
        />
      ))}
    </>
  );
}
