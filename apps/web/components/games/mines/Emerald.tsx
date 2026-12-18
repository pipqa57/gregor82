"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

function createEmeraldGeometry() {
  const vertices: number[] = [];

  const rings = [
    { y: 0.3, radius: 0.19, angle: 0 },
    { y: 0.15, radius: 0.32, angle: Math.PI / 8 },
    { y: 0.04, radius: 0.34, angle: Math.PI / 8 },
    { y: -0.31, radius: 0.055, angle: 0 },
  ];

  const sides = 8;

  function point(ring: number, index: number) {
    const layer = rings[ring];

    const angle =
      index / sides * Math.PI * 2 +
      layer.angle;

    return [
      Math.cos(angle) * layer.radius,
      layer.y,
      Math.sin(angle) * layer.radius,
    ] as const;
  }

  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;

    vertices.push(
      0, 0.3, 0,
      ...point(0, next),
      ...point(0, i),
    );

    for (let ring = 0; ring < rings.length - 1; ring++) {
      const a = point(ring, i);
      const b = point(ring, next);
      const c = point(ring + 1, i);
      const d = point(ring + 1, next);

      vertices.push(
        ...a, ...b, ...c,
        ...b, ...d, ...c,
      );
    }

    vertices.push(
      ...point(3, i),
      ...point(3, next),
      0, -0.37, 0,
    );
  }

  const geometry = new THREE.BufferGeometry();

  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3),
  );

  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  return geometry;
}

interface EmeraldProps {
  index: number;
  muted?: boolean;
}

export function Emerald({
  index,
  muted = false,
}: EmeraldProps) {
  const group = useRef<THREE.Group>(null!);

  const sparks = useRef<THREE.InstancedMesh>(null!);

  const dummy = useMemo(
    () => new THREE.Object3D(),
    [],
  );

  const geometry = useMemo(
    createEmeraldGeometry,
    [],
  );

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;

    group.current.position.y =
      0.42 + Math.sin(t * 2.4 + index) * 0.055;

    group.current.rotation.y =
      t * 0.85 + index * 0.61;

    group.current.rotation.z =
      Math.sin(t * 1.3 + index) * 0.11;

    if (muted) return;

    for (let i = 0; i < 8; i++) {
      const u = (t * 0.52 + i * 0.125) % 1;
      const angle = i * 2.399 + t * 0.64;

      dummy.position.set(
        Math.cos(angle) * 0.34,
        -0.23 + u * 0.57,
        Math.sin(angle) * 0.34,
      );

      dummy.scale.setScalar(
        Math.sin(u * Math.PI) * 0.023,
      );

      dummy.updateMatrix();

      sparks.current.setMatrixAt(i, dummy.matrix);
    }

    sparks.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={group}>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial
          color={muted ? "#337e69" : "#11f184"}
          emissive="#00a965"
          emissiveIntensity={muted ? 0.16 : 0.76}
          metalness={0.08}
          roughness={0.055}
          transmission={muted ? 0.14 : 0.46}
          thickness={0.57}
          ior={1.79}
          attenuationColor="#04cf81"
          attenuationDistance={0.54}
          clearcoat={1}
          clearcoatRoughness={0.04}
          flatShading
          side={THREE.DoubleSide}
          transparent={muted}
          opacity={muted ? 0.42 : 1}
        />
      </mesh>

      {!muted && (
        <>
          <mesh geometry={geometry} scale={0.72}>
            <meshBasicMaterial
              color={new THREE.Color(0.1, 2.4, 0.95)}
              transparent
              opacity={0.34}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>

          <instancedMesh
            ref={sparks}
            args={[undefined, undefined, 8]}
            frustumCulled={false}
          >
            <octahedronGeometry args={[1, 0]} />

            <meshBasicMaterial
              color={new THREE.Color(2.2, 3.4, 1.2)}
              toneMapped={false}
            />
          </instancedMesh>
        </>
      )}
    </group>
  );
}
