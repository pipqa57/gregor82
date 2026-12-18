"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { serverClock } from "@/lib/network/clock";
import { seededRandom } from "@/lib/graphics/procedural";

interface ParticleBurstProps {
  startsAt: number;
  position?: [number, number, number];
  duration?: number;
  count?: number;
  seed?: number;
  colors?: string[];
  energy?: number;
  gravity?: number;
  confetti?: boolean;
  upward?: boolean;
}

const DEFAULT_COLORS = ["#55e8ff", "#ffffff", "#a98aff"];

export function ParticleBurst({
  startsAt,
  position = [0, 0, 0],
  duration = 900,
  count = 48,
  seed = 51,
  colors = DEFAULT_COLORS,
  energy = 2.4,
  gravity = 4.8,
  confetti = false,
  upward = false,
}: ParticleBurstProps) {
  const mesh = useRef<THREE.InstancedMesh>(null!);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  const data = useMemo(() => {
    const random = seededRandom(seed);

    return Array.from({ length: count }, () => {
      const angle = random() * Math.PI * 2;

      const vertical = upward
        ? 0.5 + random() * 0.8
        : random() * 2 - 1;

      const force = energy * (0.42 + random() * 0.85);

      return {
        x: Math.cos(angle) * force,
        y: vertical * force,
        z: Math.sin(angle) * force * 0.65,

        rotationX: (random() - 0.5) * 18,
        rotationY: (random() - 0.5) * 24,

        size: 0.025 + random() * 0.048,
        delay: random() * 0.12,
        colorIndex: Math.floor(random() * colors.length),
      };
    });
  }, [count, seed, energy, upward, colors.length]);

  useLayoutEffect(() => {
    const instance = mesh.current;

    const color = new THREE.Color();

    instance.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    data.forEach((particle, index) => {
      color
        .set(colors[particle.colorIndex] ?? "#ffffff")
        .multiplyScalar(confetti ? 1.3 : 3.2);

      instance.setColorAt(index, color);
    });

    if (instance.instanceColor) {
      instance.instanceColor.needsUpdate = true;
    }
  }, [colors, data, confetti]);

  useFrame(() => {
    const instance = mesh.current;

    const t = (serverClock.now() - startsAt) / duration;

    instance.visible = t >= 0 && t < 1;

    if (!instance.visible) return;

    for (let i = 0; i < count; i++) {
      const particle = data[i];

      const u = Math.max(0, t - particle.delay);
      const seconds = u * duration * 0.001;

      const fade = Math.pow(1 - u, 1.6);

      dummy.position.set(
        particle.x * seconds,
        particle.y * seconds -
          gravity * seconds * seconds * 0.5,
        particle.z * seconds,
      );

      dummy.rotation.set(
        seconds * particle.rotationX,
        seconds * particle.rotationY,
        seconds * 5,
      );

      const size = u > 0 ? particle.size * fade : 0;

      dummy.scale.set(
        size,
        size * (confetti ? 2.5 : 1.2),
        size * (confetti ? 0.16 : 1),
      );

      dummy.updateMatrix();

      instance.setMatrixAt(i, dummy.matrix);
    }

    instance.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, count]}
      position={position}
      frustumCulled={false}
      visible={false}
    >
      {confetti ? (
        <boxGeometry args={[1, 1, 1]} />
      ) : (
        <icosahedronGeometry args={[1, 0]} />
      )}

      <meshBasicMaterial
        toneMapped={false}
        transparent={!confetti}
        depthWrite={confetti}
        blending={
          confetti
            ? THREE.NormalBlending
            : THREE.AdditiveBlending
        }
      />
    </instancedMesh>
  );
}
