"use client";

import {
  useMemo,
  useRef
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

interface Props {
  position: [number, number, number];
  color?: string;
  count?: number;
  duration?: number;
  delay?: number;
}

export default function ParticleBurst({
  position,
  color = "#ff7142",
  count = 120,
  duration = 1.4,
  delay = 0
}: Props) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const light = useRef<THREE.PointLight>(null!);
  const ring = useRef<THREE.Mesh>(null!);

  const age = useRef(0);

  const dummy = useMemo(
    () => new THREE.Object3D(),
    []
  );

  const particles = useMemo(
    () => Array.from(
      { length: count },
      () => {
        const direction = new THREE.Vector3(
          Math.random() - 0.5,
          Math.random() - 0.5,
          Math.random() * 0.85
        );

        direction.normalize();

        return {
          velocity: direction.multiplyScalar(
            1.2 + Math.random() * 4
          ),

          size: 0.018 + Math.random() * 0.043,

          spin: new THREE.Vector3(
            Math.random() * 13,
            Math.random() * 13,
            Math.random() * 13
          ),

          lifetime: 0.55 + Math.random() * 0.45
        };
      }
    ),
    [count]
  );

  useFrame((_, delta) => {
    age.current += delta;

    const time = age.current - delay;

    const active = time >= 0 && time <= duration;

    mesh.current.visible = active;
    ring.current.visible = active;

    if (!active) {
      light.current.intensity = 0;
      return;
    }

    const progress = time / duration;

    light.current.intensity =
      45 * Math.exp(-time * 9);

    ring.current.scale.setScalar(
      0.1 + time * 2.35
    );

    const ringMaterial =
      ring.current.material as THREE.MeshBasicMaterial;

    ringMaterial.opacity = Math.max(
      0,
      (1 - time * 1.8) * 0.9
    );

    const decay = 2.5;

    const distance =
      (1 - Math.exp(-decay * time)) / decay;

    particles.forEach((particle, index) => {
      const life = Math.max(
        0,
        1 - progress / particle.lifetime
      );

      dummy.position
        .copy(particle.velocity)
        .multiplyScalar(distance);

      dummy.position.y -= time * time * 0.85;

      dummy.rotation.set(
        particle.spin.x * time,
        particle.spin.y * time,
        particle.spin.z * time
      );

      dummy.scale.setScalar(
        particle.size * life
      );

      dummy.updateMatrix();

      mesh.current.setMatrixAt(
        index,
        dummy.matrix
      );
    });

    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group position={position}>
      <pointLight
        ref={light}
        color={color}
        distance={4}
        intensity={0}
      />

      <instancedMesh
        ref={mesh}
        args={[undefined, undefined, count]}
        frustumCulled={false}
        visible={false}
      >
        <icosahedronGeometry args={[1, 0]} />

        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={2.8}
          roughness={0.36}
          metalness={0.25}
          toneMapped={false}
        />
      </instancedMesh>

      <mesh ref={ring} visible={false}>
        <ringGeometry args={[0.85, 1, 72]} />

        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.7}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
