"use client";

import {
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";

import { RoundedBox } from "@react-three/drei";

import * as THREE from "three";

import type {
  QuaternionTuple,
} from "./protocol";

const PIPS: Record<
  number,
  Array<[number, number]>
> = {
  1: [[0, 0]],

  2: [
    [-1, -1],
    [1, 1],
  ],

  3: [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],

  4: [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ],

  5: [
    [-1, -1],
    [-1, 1],
    [0, 0],
    [1, -1],
    [1, 1],
  ],

  6: [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [1, -1],
    [1, 0],
    [1, 1],
  ],
};

const FACE_TRANSFORMS: Record<
  number,
  {
    position: [number, number, number];
    rotation: [number, number, number];
  }
> = {
  1: {
    position: [0, 0.515, 0],
    rotation: [-Math.PI / 2, 0, 0],
  },

  6: {
    position: [0, -0.515, 0],
    rotation: [Math.PI / 2, 0, 0],
  },

  2: {
    position: [0.515, 0, 0],
    rotation: [0, Math.PI / 2, 0],
  },

  5: {
    position: [-0.515, 0, 0],
    rotation: [0, -Math.PI / 2, 0],
  },

  3: {
    position: [0, 0, 0.515],
    rotation: [0, 0, 0],
  },

  4: {
    position: [0, 0, -0.515],
    rotation: [0, Math.PI, 0],
  },
};

interface CrystalDieProps {
  markings: QuaternionTuple;
  accent: string;
}

export function CrystalDie({
  markings,
  accent,
}: CrystalDieProps) {
  const pips = useRef<THREE.InstancedMesh>(null!);

  const glow = useRef<THREE.InstancedMesh>(null!);

  const quaternion = useMemo(
    () => new THREE.Quaternion(...markings),
    [markings],
  );

  useLayoutEffect(() => {
    const face = new THREE.Object3D();
    const pip = new THREE.Object3D();

    const local = new THREE.Vector3();

    let index = 0;

    for (let value = 1; value <= 6; value++) {
      const transform = FACE_TRANSFORMS[value];

      face.position.set(...transform.position);

      face.rotation.set(...transform.rotation);

      face.updateMatrix();

      for (const [x, y] of PIPS[value]) {
        local.set(
          x * 0.227,
          y * 0.227,
          0,
        );

        local.applyMatrix4(face.matrix);

        pip.position.copy(local);

        pip.quaternion.copy(face.quaternion);

        pip.scale.set(0.078, 0.078, 0.044);

        pip.updateMatrix();

        pips.current.setMatrixAt(index, pip.matrix);

        pip.scale.set(0.103, 0.103, 0.058);

        pip.updateMatrix();

        glow.current.setMatrixAt(index, pip.matrix);

        index++;
      }
    }

    pips.current.instanceMatrix.needsUpdate = true;
    glow.current.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group>
      <RoundedBox
        args={[1.06, 1.06, 1.06]}
        radius={0.135}
        smoothness={6}
      >
        <meshPhysicalMaterial
          color="#53637f"
          roughness={0.072}
          metalness={0.12}
          transmission={0.61}
          thickness={0.87}
          ior={1.57}
          clearcoat={1}
          clearcoatRoughness={0.047}
          attenuationColor="#24476b"
          attenuationDistance={0.89}
          envMapIntensity={1.55}
        />
      </RoundedBox>

      <RoundedBox
        args={[0.86, 0.86, 0.86]}
        radius={0.115}
        smoothness={4}
      >
        <meshPhysicalMaterial
          color="#142238"
          roughness={0.23}
          metalness={0.42}
          clearcoat={0.85}
          transparent
          opacity={0.66}
        />
      </RoundedBox>

      <group quaternion={quaternion}>
        <instancedMesh
          ref={pips}
          args={[undefined, undefined, 21]}
        >
          <sphereGeometry args={[1, 18, 12]} />

          <meshStandardMaterial
            color="#f8ffff"
            emissive={accent}
            emissiveIntensity={2.75}
            roughness={0.13}
            metalness={0.16}
            toneMapped={false}
          />
        </instancedMesh>

        <instancedMesh
          ref={glow}
          args={[undefined, undefined, 21]}
        >
          <sphereGeometry args={[1, 12, 8]} />

          <meshBasicMaterial
            color={accent}
            transparent
            opacity={0.24}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </instancedMesh>
      </group>
    </group>
  );
}
