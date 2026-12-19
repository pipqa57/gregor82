"use client";

import {
  useRef,

  type ReactNode,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import type {
  FlightRenderFrame,
} from "./flightFrame";

interface ExplosionAnchorProps {
  frame: FlightRenderFrame;

  children: ReactNode;
}

export function ExplosionAnchor({
  frame,
  children,
}: ExplosionAnchorProps) {
  const group = useRef<THREE.Group>(null!);

  useFrame(() => {
    const active =
      frame.phase === "CRASHED" &&
      frame.explosionAge < 3.2;

    group.current.visible = active;

    if (!active) return;

    group.current.position.copy(
      frame.explosionPosition,
    );
  }, -7);

  return (
    <group ref={group} visible={false}>
      {children}
    </group>
  );
}
