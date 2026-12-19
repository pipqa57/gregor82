"use client";

import {
  useRef,

  type ReactNode,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import {
  FLIGHT_CONFIG,
} from "./flightMath";

import type {
  FlightRenderFrame,
} from "./flightFrame";

import { NozzleExhaust } from "./NozzleExhaust";

interface RocketAssemblyProps {
  frame: FlightRenderFrame;

  children: ReactNode;
}

export function RocketAssembly({
  frame,
  children,
}: RocketAssemblyProps) {
  const rocket = useRef<THREE.Group>(null!);

  const nozzle = useRef<THREE.Group>(null!);

  useFrame(() => {
    const model = rocket.current;

    model.visible =
      frame.initialized &&
      frame.isVisible;

    if (!frame.initialized) return;

    model.position.copy(
      frame.pose.position,
    );

    model.quaternion.copy(
      frame.pose.quaternion,
    );

    model.updateWorldMatrix(
      true,

      true,
    );

    nozzle.current.getWorldPosition(
      frame.nozzleWorld,
    );
  }, -8);

  return (
    <group ref={rocket}>
      {children}

      <group
        ref={nozzle}

        name="EngineNozzleAnchor"

        position={[
          0,
          FLIGHT_CONFIG.nozzleLocalY,
          0,
        ]}
      >
        <NozzleExhaust frame={frame} />
      </group>
    </group>
  );
}
