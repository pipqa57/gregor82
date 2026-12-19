"use client";

import type {
  MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";

import { useOrbit } from "@/stores/orbit";

import {
  serverClock,

  visualCrashElapsed,

  visualCrashX100,
} from "@/lib/network/clock";

import {
  crashDurationMs,
} from "@orbit/shared";

import {
  sampleRocketFlight,
} from "./flightMath";

import type {
  FlightRenderFrame,
} from "./flightFrame";

interface FlightControllerProps {
  frame: FlightRenderFrame;

  impact: MutableRefObject<number>;
}

export function FlightController({
  frame,
  impact,
}: FlightControllerProps) {
  useFrame(() => {
    const crash = useOrbit.getState().crash;

    if (!crash) {
      frame.isVisible = false;

      impact.current = 0;

      return;
    }

    const now = serverClock.now();

    const changed =
      frame.roundId !== crash.roundId;

    frame.roundChanged = changed;

    if (changed) {
      frame.roundId = crash.roundId;

      frame.elapsedSeconds = 0;

      frame.multiplierX100 = 100;

      frame.explosionAt = 0;

      frame.explosionAge = 0;

      frame.explosionPower = 0;

      impact.current = 0;
    }

    frame.phase = crash.phase;

    frame.isFlying =
      crash.phase === "FLYING";

    frame.isVisible =
      crash.phase !== "CRASHED";

    if (crash.phase === "WAITING") {
      frame.elapsedSeconds = 0;

      frame.multiplierX100 = 100;

      frame.explosionPower = 0;

      impact.current = 0;

      sampleRocketFlight(0, frame.pose);

      frame.nozzleWorld.copy(
        frame.pose.nozzle,
      );
    }

    if (crash.phase === "FLYING") {
      const predicted =
        visualCrashElapsed(crash, now) / 1000;

      frame.elapsedSeconds = Math.max(
        frame.elapsedSeconds,

        predicted,
      );

      frame.multiplierX100 = visualCrashX100(
        crash,

        now,
      );

      sampleRocketFlight(
        frame.elapsedSeconds,

        frame.pose,
      );

      frame.nozzleWorld.copy(
        frame.pose.nozzle,
      );

      frame.explosionPower = 0;

      impact.current = 0;
    }

    if (crash.phase === "CRASHED") {
      const finalElapsed =
        crashDurationMs(
          crash.multiplierX100,
        );

      const finalSeconds = Math.max(
        0,

        finalElapsed / 1000,
      );

      frame.elapsedSeconds = finalSeconds;

      frame.multiplierX100 =
        crash.multiplierX100;

      sampleRocketFlight(
        finalSeconds,

        frame.pose,
      );

      frame.nozzleWorld.copy(
        frame.pose.nozzle,
      );

      frame.explosionPosition.copy(
        frame.pose.position,
      );

      if (frame.explosionAt === 0) {
        frame.explosionAt =
          crash.startsAt + finalElapsed;
      }

      frame.explosionAge = Math.max(
        0,

        (now - frame.explosionAt) / 1000,
      );

      frame.explosionPower = Math.exp(
        -frame.explosionAge * 7.5,
      );

      impact.current =
        frame.explosionPower;
    }

    frame.initialized = true;
  }, -10);

  return null;
}
