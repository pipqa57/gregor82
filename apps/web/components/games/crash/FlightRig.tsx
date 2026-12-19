"use client";

import {
  useMemo,

  type MutableRefObject,

  type ReactNode,
} from "react";

import { useFrame } from "@react-three/fiber";

import {
  createFlightRenderFrame,

  type FlightRenderFrame,
} from "./flightFrame";

import {
  createFlightEnvironment,

  updateFlightEnvironment,

  type FlightEnvironment,
} from "./environmentFrame";

import { FlightController } from "./FlightController";

import { CinematicCamera } from "./CinematicCamera";

import { RocketAssembly } from "./RocketAssembly";

import { NozzleTrail } from "./NozzleTrail";

interface FlightRigProps {
  impact: MutableRefObject<number>;

  rocket: ReactNode;

  scenery?: (
    frame: FlightRenderFrame,

    environment: FlightEnvironment,
  ) => ReactNode;

  explosion?: (
    frame: FlightRenderFrame,
  ) => ReactNode;

  capsules?: (
    frame: FlightRenderFrame,
  ) => ReactNode;
}

export function FlightRig({
  impact,

  rocket,

  scenery,

  explosion,

  capsules,
}: FlightRigProps) {
  const frame = useMemo(
    createFlightRenderFrame,

    [],
  );

  const environment = useMemo(
    createFlightEnvironment,

    [],
  );

  useFrame(() => {
    updateFlightEnvironment(
      frame,

      environment,
    );
  }, -9);

  return (
    <>
      <FlightController
        frame={frame}

        impact={impact}
      />

      <CinematicCamera
        frame={frame}
      />

      {scenery?.(
        frame,

        environment,
      )}

      <RocketAssembly frame={frame}>
        {rocket}
      </RocketAssembly>

      <NozzleTrail frame={frame} />

      {capsules?.(frame)}

      {explosion?.(frame)}
    </>
  );
}
