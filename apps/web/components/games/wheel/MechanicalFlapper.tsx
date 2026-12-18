"use client";

import {
  useRef,
  type MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { sound } from "@/lib/audio/SoundEngine";

export interface FlapperSignal {
  crossings: number;
  speed: number;
  audible: boolean;
}

export function MechanicalFlapper({
  signal,
}: {
  signal: MutableRefObject<FlapperSignal>;
}) {
  const pivot = useRef<THREE.Group>(null!);

  const position = useRef(0);
  const velocity = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(0.04, delta);

    const data = signal.current;

    if (data.crossings > 0) {
      const strength = Math.min(
        1,
        0.16 + data.speed / 13,
      );

      velocity.current -=
        Math.min(3, data.crossings) *
        strength *
        5.8;

      if (data.audible) {
        sound.ratchet(strength);
      }

      data.crossings = 0;
    }

    const steps = Math.max(1, Math.ceil(dt / 0.008));

    const step = dt / steps;

    for (let i = 0; i < steps; i++) {
      const acceleration =
        -365 * position.current -
        20 * velocity.current;

      velocity.current += acceleration * step;
      position.current += velocity.current * step;

      if (position.current < -0.49) {
        position.current = -0.49;
        velocity.current *= -0.22;
      }

      if (position.current > 0.11) {
        position.current = 0.11;
        velocity.current *= -0.3;
      }
    }

    pivot.current.rotation.z = position.current;
  });

  return (
    <group position={[0, 4.02, 0.49]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.22, 0.24, 0.2, 32]} />

        <meshPhysicalMaterial
          color="#b19a72"
          metalness={0.98}
          roughness={0.22}
          clearcoat={1}
        />
      </mesh>

      <group ref={pivot}>
        <mesh position={[0, -0.29, 0.095]}>
          <boxGeometry args={[0.17, 0.59, 0.075]} />

          <meshPhysicalMaterial
            color="#ffba55"
            metalness={0.79}
            roughness={0.18}
            clearcoat={1}
          />
        </mesh>

        <mesh
          position={[0, -0.59, 0.095]}
          rotation={[0, 0, Math.PI]}
        >
          <coneGeometry args={[0.145, 0.22, 4]} />

          <meshStandardMaterial
            color="#ffe4ad"
            emissive="#ffae4a"
            emissiveIntensity={1.55}
            metalness={0.54}
            roughness={0.16}
          />
        </mesh>
      </group>

      <mesh position={[0, 0, 0.19]}>
        <sphereGeometry args={[0.11, 20, 12]} />

        <meshStandardMaterial
          color="#ffe9c2"
          emissive="#ffb555"
          emissiveIntensity={0.8}
          metalness={0.93}
          roughness={0.12}
        />
      </mesh>
    </group>
  );
}
