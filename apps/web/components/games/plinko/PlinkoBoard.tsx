"use client";

import {
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";

import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";

import * as THREE from "three";

import type { PlinkoRows } from "@orbit/shared";

import { serverClock } from "@/lib/network/clock";

import {
  PLINKO,
  boardSpacing,
  pinIndex,
  pinX,
  pinY,
  rowSpacing,
} from "./trajectory";

interface PlinkoBoardProps {
  rows: PlinkoRows;
  impacts: Float64Array;
}

export function PlinkoBoard({
  rows,
  impacts,
}: PlinkoBoardProps) {
  const pins = useRef<THREE.InstancedMesh>(null!);
  const rings = useRef<THREE.InstancedMesh>(null!);

  const count = rows * (rows + 1) / 2;

  const object = useMemo(
    () => new THREE.Object3D(),
    [],
  );

  const color = useMemo(
    () => new THREE.Color(),
    [],
  );

  const points = useMemo(() => {
    const horizontal = boardSpacing(rows);
    const vertical = rowSpacing(rows);

    const result = new Float32Array(count * 2);

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column <= row; column++) {
        const i = pinIndex(row, column);

        result[i * 2] = pinX(
          row,
          column,
          horizontal,
        );

        result[i * 2 + 1] = pinY(row, vertical);
      }
    }

    return result;
  }, [rows, count]);

  useLayoutEffect(() => {
    const diameter = Math.min(
      0.16,
      boardSpacing(rows) * 0.235,
    );

    for (let i = 0; i < count; i++) {
      object.position.set(
        points[i * 2],
        points[i * 2 + 1],
        PLINKO.pinZ,
      );

      object.rotation.set(Math.PI / 2, 0, 0);

      object.scale.set(
        diameter,
        0.23,
        diameter,
      );

      object.updateMatrix();

      pins.current.setMatrixAt(i, object.matrix);

      pins.current.setColorAt(
        i,
        color.set("#89acc6"),
      );

      object.scale.setScalar(0);
      object.updateMatrix();

      rings.current.setMatrixAt(i, object.matrix);
    }

    pins.current.instanceMatrix.needsUpdate = true;
    rings.current.instanceMatrix.needsUpdate = true;

    rings.current.instanceMatrix.setUsage(
      THREE.DynamicDrawUsage,
    );

    if (pins.current.instanceColor) {
      pins.current.instanceColor.needsUpdate = true;
    }
  }, [count, rows, points, color, object]);

  useFrame(() => {
    const now = serverClock.now();

    for (let i = 0; i < count; i++) {
      const age = now - impacts[i];

      const active =
        impacts[i] > 0 &&
        age >= 0 &&
        age < 260;

      if (active) {
        const t = age / 260;
        const strength = (1 - t) ** 2;

        color.setRGB(
          0.48 + strength * 3.2,
          0.7 + strength * 4.2,
          0.88 + strength * 4.8,
        );

        object.position.set(
          points[i * 2],
          points[i * 2 + 1],
          0.245,
        );

        object.rotation.set(0, 0, 0);

        object.scale.setScalar(
          (0.08 + t * 0.23) *
            (1 - t ** 6),
        );
      } else {
        color.set("#89acc6");

        object.scale.setScalar(0);
      }

      pins.current.setColorAt(i, color);

      object.updateMatrix();

      rings.current.setMatrixAt(i, object.matrix);
    }

    if (pins.current.instanceColor) {
      pins.current.instanceColor.needsUpdate = true;
    }

    rings.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <RoundedBox
        args={[10.35, 9.5, 0.3]}
        radius={0.32}
        smoothness={5}
        position={[0, 0.12, -0.43]}
      >
        <meshPhysicalMaterial
          color="#101829"
          metalness={0.85}
          roughness={0.32}
          clearcoat={0.9}
        />
      </RoundedBox>

      <RoundedBox
        args={[9.95, 9.05, 0.12]}
        radius={0.24}
        smoothness={4}
        position={[0, 0.13, -0.235]}
      >
        <meshStandardMaterial
          color="#07101e"
          metalness={0.34}
          roughness={0.48}
        />
      </RoundedBox>

      {[-1, 1].map((side) => (
        <group key={side}>
          <RoundedBox
            args={[0.22, 8.95, 0.52]}
            radius={0.09}
            smoothness={5}
            position={[side * 5.02, 0.1, 0]}
          >
            <meshPhysicalMaterial
              color="#27394d"
              metalness={0.96}
              roughness={0.2}
              clearcoat={1}
            />
          </RoundedBox>

          <mesh position={[side * 4.91, 0.12, 0.25]}>
            <boxGeometry args={[0.034, 8.53, 0.045]} />

            <meshStandardMaterial
              color="#55e8ff"
              emissive="#29d9ff"
              emissiveIntensity={3.2}
              toneMapped={false}
            />
          </mesh>

          <mesh
            position={[side * 2.39, 0.15, -0.08]}
            rotation={[0, 0, side * -0.557]}
          >
            <boxGeometry args={[0.026, 8.1, 0.025]} />

            <meshBasicMaterial
              color="#394d82"
              transparent
              opacity={0.32}
            />
          </mesh>
        </group>
      ))}

      <instancedMesh
        ref={pins}
        args={[undefined, undefined, count]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.5, 0.56, 1, 16]} />

        <meshPhysicalMaterial
          color="#ffffff"
          metalness={0.78}
          roughness={0.21}
          clearcoat={1}
          clearcoatRoughness={0.12}
        />
      </instancedMesh>

      <instancedMesh
        ref={rings}
        args={[undefined, undefined, count]}
        frustumCulled={false}
      >
        <ringGeometry args={[0.83, 1, 32]} />

        <meshBasicMaterial
          color={new THREE.Color(0.35, 2.7, 3.8)}
          transparent
          opacity={0.8}
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </instancedMesh>

      <mesh
        position={[0, 0.38, 0.54]}
        renderOrder={5}
      >
        <boxGeometry args={[9.72, 8.42, 0.045]} />

        <meshPhysicalMaterial
          color="#dff7ff"
          transmission={0.92}
          transparent
          opacity={0.15}
          thickness={0.055}
          ior={1.43}
          roughness={0.045}
          metalness={0}
          clearcoat={1}
          clearcoatRoughness={0.08}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
