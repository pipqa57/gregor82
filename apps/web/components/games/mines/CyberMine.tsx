"use client";

import {
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { serverClock } from "@/lib/network/clock";

interface CyberMineProps {
  exploded: boolean;
  startsAt: number;
  muted?: boolean;
}

export function CyberMine({
  exploded,
  startsAt,
  muted = false,
}: CyberMineProps) {
  const core = useRef<THREE.Group>(null!);

  const spikes =
    useRef<THREE.InstancedMesh>(null!);

  const material =
    useRef<THREE.MeshPhysicalMaterial>(null!);

  const object = useMemo(
    () => new THREE.Object3D(),
    [],
  );

  useLayoutEffect(() => {
    const normal = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);

    const count = 18;

    for (let i = 0; i < count; i++) {
      const y = 1 - (i + 0.5) * 2 / count;

      const radius = Math.sqrt(1 - y * y);

      const angle = i * Math.PI * (3 - Math.sqrt(5));

      normal.set(
        Math.cos(angle) * radius,
        y,
        Math.sin(angle) * radius,
      );

      object.position.copy(normal).multiplyScalar(0.29);

      object.quaternion.setFromUnitVectors(up, normal);

      object.scale.set(0.064, 0.17, 0.064);

      object.updateMatrix();

      spikes.current.setMatrixAt(i, object.matrix);
    }

    spikes.current.instanceMatrix.needsUpdate = true;
  }, [object]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;

    const age = serverClock.now() - startsAt;

    const charging =
      exploded && age >= 0 && age < 150;

    const wave = charging
      ? age / 150
      : 0;

    core.current.rotation.y = t * 0.8;

    core.current.rotation.x =
      Math.sin(t * 0.74) * 0.12;

    const scale =
      1 +
      Math.sin(t * 4.2) * 0.025 +
      wave * 0.42;

    core.current.scale.setScalar(scale);

    material.current.emissiveIntensity =
      muted
        ? 0.28
        : 0.95 +
          Math.sin(t * 5.4) * 0.16 +
          wave * 9;
  });

  return (
    <group ref={core} position={[0, 0.38, 0]}>
      <mesh>
        <icosahedronGeometry args={[0.262, 2]} />

        <meshPhysicalMaterial
          ref={material}
          color="#740b24"
          emissive="#ff143d"
          emissiveIntensity={1}
          metalness={0.67}
          roughness={0.2}
          clearcoat={1}
          transparent={muted}
          opacity={muted ? 0.53 : 1}
        />
      </mesh>

      <instancedMesh
        ref={spikes}
        args={[undefined, undefined, 18]}
      >
        <coneGeometry args={[1, 1, 6]} />

        <meshPhysicalMaterial
          color="#a8a6b9"
          metalness={0.97}
          roughness={0.25}
          emissive="#7d1321"
          emissiveIntensity={muted ? 0.15 : 0.5}
          transparent={muted}
          opacity={muted ? 0.49 : 1}
        />
      </instancedMesh>

      {[0, 1, 2].map((index) => (
        <mesh
          key={index}
          rotation={[
            index * Math.PI / 3,
            Math.PI / 4,
            0,
          ]}
        >
          <torusGeometry args={[0.272, 0.012, 6, 36]} />

          <meshStandardMaterial
            color="#ff4962"
            emissive="#ff2449"
            emissiveIntensity={muted ? 0.4 : 2.2}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
