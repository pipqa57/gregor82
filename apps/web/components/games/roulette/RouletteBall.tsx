"use client";

import {
  useRef,
  type MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import {
  WHEEL,
  polar,
} from "./geometry";

import type {
  RouletteFrame,
} from "./physics";

export function RouletteBall({
  frame,
}: {
  frame: MutableRefObject<RouletteFrame>;
}) {
  const ball = useRef<THREE.Mesh>(null);

  const shadow =
    useRef<THREE.Mesh>(null);

  useFrame(() => {
    const data = frame.current;

    if (!ball.current || !shadow.current) {
      return;
    }

    const visible =
      data.active ||
      data.targetIndex >= 0;

    ball.current.visible = visible;

    shadow.current.visible = visible;

    if (!visible) {
      return;
    }

    polar(
      data.radius,
      data.ballAngle,
      data.height,
      ball.current.position,
    );

    ball.current.rotation.set(
      data.ballSpin,

      data.ballAngle,

      data.ballSpin * 0.28,
    );

    shadow.current.position.set(
      ball.current.position.x,

      data.height -
        WHEEL.ballRadius +
        0.003,

      ball.current.position.z,
    );
  });

  return (
    <>
      <mesh ref={ball}>
        <sphereGeometry
          args={[WHEEL.ballRadius, 48, 32]}
        />

        <meshPhysicalMaterial
          color="#F3F0E7"
          roughness={0.105}
          metalness={0.32}
          clearcoat={1}
          clearcoatRoughness={0.055}
          ior={1.47}
          reflectivity={0.92}
          envMapIntensity={1.55}
        />
      </mesh>

      <mesh
        ref={shadow}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <circleGeometry
          args={[WHEEL.ballRadius * 0.94, 24]}
        />

        <meshBasicMaterial
          color="#000000"
          transparent
          opacity={0.27}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}
