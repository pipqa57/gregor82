"use client";

import {
  useEffect,
  useMemo,
  useRef,
  type MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import { useOrbit } from "@/stores/orbit";

import {
  usePreferences,
} from "@/stores/preferences";

import {
  serverClock,
  visualCrashElapsed,
  visualCrashX100,
} from "@/lib/network/clock";

import {
  sound,
} from "@/lib/audio/SoundEngine";

import {
  smoothstep,
} from "@/lib/graphics/procedural";

import {
  StudioEnvironment,
} from "@/components/graphics/StudioEnvironment";

import {
  createFlightFrame,
  updateFlight,
} from "./flight";

import { RocketModel } from "./RocketModel";

import { LaunchPlatform } from "./LaunchPlatform";

import { AtmosphericSky } from "./AtmosphericSky";

import { OrbitalWorld } from "./OrbitalWorld";

import { RocketExhaust } from "./RocketExhaust";

import { FlightTrail } from "./FlightTrail";

import { RocketExplosion } from "./RocketExplosion";

import { CashoutCapsules } from "./CashoutCapsules";

export function CrashScene({
  impact,
}: {
  impact: MutableRefObject<number>;
}) {
  const flight = useRef(
    createFlightFrame(),
  );

  const rocket =
    useRef<THREE.Group>(null);

  const previousRound = useRef("");

  const boomTimestamp =
    useRef<number | null>(null);

  const lastAudioTime = useRef(0);

  const reduced = usePreferences(
    (state) => state.reducedEffects,
  );

  const cameraRig = useMemo(
    () => ({
      position:
        new THREE.Vector3(0, 3.7, 9.5),

      target:
        new THREE.Vector3(0, 2.1, 0),

      desired:
        new THREE.Vector3(),

      lookAt:
        new THREE.Vector3(),

      initialized: false,
    }),

    [],
  );

  useEffect(() => {
    return () => {
      sound.stopEngine();

      impact.current = 0;
    };
  }, [impact]);

  useFrame(({ camera, clock }, rawDelta) => {
    const state = useOrbit.getState();

    const crash = state.crash;

    if (!crash || !rocket.current) {
      return;
    }

    const frame = flight.current;

    const now = serverClock.now();

    const delta = Math.min(
      rawDelta,
      0.07,
    );

    if (
      previousRound.current !==
      crash.roundId
    ) {
      previousRound.current =
        crash.roundId;

      boomTimestamp.current = null;

      cameraRig.initialized = false;

      sound.stopEngine();
    }

    frame.phase = crash.phase;

    frame.roundId = crash.roundId;

    frame.waitingSeconds = Math.max(
      0,
      (crash.startsAt - now) / 1000,
    );

    const elapsed =
      visualCrashElapsed(crash, now) /
      1000;

    updateFlight(
      frame,
      elapsed,
    );

    frame.multiplier =
      visualCrashX100(crash, now) / 100;

    if (crash.phase === "CRASHED") {
      if (boomTimestamp.current === null) {
        boomTimestamp.current =
          Math.min(
            now,
            crash.startsAt +
            crash.elapsedMs,
          );
      }

      frame.explosionAge = Math.max(
        0,
        (now - boomTimestamp.current) /
        1000,
      );
    } else {
      frame.explosionAge = 0;
    }

    rocket.current.visible =
      crash.phase !== "CRASHED";

    rocket.current.position.copy(
      frame.position,
    );

    rocket.current.rotation.z =
      frame.rotation;

    rocket.current.rotation.y =
      Math.sin(elapsed * 0.42) * 0.075;

    const progress = smoothstep(
      0,
      8,
      elapsed,
    );

    const pullback =
      9.5 +
      progress * 4.4 +
      frame.intensity * 5.6;

    cameraRig.desired.set(
      frame.position.x -
        progress *
        (2.1 + frame.intensity * 2),

      frame.position.y +
        1.4 -
        progress *
        (2.5 + frame.intensity * 1.8),

      frame.position.z +
        pullback,
    );

    cameraRig.lookAt.set(
      frame.position.x -
        progress * 1.55,

      frame.position.y -
        progress * 1.12,

      frame.position.z,
    );

    if (!cameraRig.initialized) {
      cameraRig.position.copy(
        cameraRig.desired,
      );

      cameraRig.target.copy(
        cameraRig.lookAt,
      );

      cameraRig.initialized = true;
    }

    const follow =
      1 -
      Math.exp(
        -delta *
        (3.8 + frame.intensity * 4.5),
      );

    cameraRig.position.lerp(
      cameraRig.desired,
      follow,
    );

    cameraRig.target.lerp(
      cameraRig.lookAt,
      1 - Math.exp(-delta * 5.5),
    );

    camera.position.copy(
      cameraRig.position,
    );

    if (!reduced) {
      const shake =
        crash.phase === "CRASHED"
          ? 0.24 *
            Math.exp(
              -frame.explosionAge * 7,
            )
          : 0.019 *
            smoothstep(
              3,
              12,
              frame.multiplier,
            );

      const t = clock.elapsedTime;

      camera.position.x +=
        Math.sin(t * 87) * shake;

      camera.position.y +=
        Math.sin(t * 111) * shake;

      camera.position.z +=
        Math.cos(t * 93) * shake * 0.6;
    }

    camera.lookAt(cameraRig.target);

    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov =
        45 +
        progress * 10 +
        frame.intensity * 7;

      const nextFov =
        THREE.MathUtils.damp(
          camera.fov,
          targetFov,
          2.6,
          delta,
        );

      if (
        Math.abs(nextFov - camera.fov) >
        0.001
      ) {
        camera.fov = nextFov;

        camera.updateProjectionMatrix();
      }
    }

    if (
      crash.phase === "FLYING" &&
      state.connection === "ONLINE" &&
      !document.hidden
    ) {
      if (
        now - lastAudioTime.current >
        50
      ) {
        sound.updateEngine(
          Math.floor(
            frame.multiplier * 100,
          ),
        );

        lastAudioTime.current = now;
      }
    } else {
      sound.stopEngine();
    }
  }, -2);

  return (
    <>
      <AtmosphericSky flight={flight} />

      <StudioEnvironment />

      <hemisphereLight
        color="#BEDCFF"
        groundColor="#241D33"
        intensity={1.4}
      />

      <directionalLight
        position={[-8, 10, 6]}
        color="#FFE4CB"
        intensity={2.8}
      />

      <directionalLight
        position={[5, -2, -6]}
        color="#6D8DFF"
        intensity={1.7}
      />

      <LaunchPlatform flight={flight} />

      <OrbitalWorld flight={flight} />

      <FlightTrail flight={flight} />

      <group ref={rocket}>
        <RocketModel />

        <RocketExhaust flight={flight} />
      </group>

      <RocketExplosion
        flight={flight}
        impact={impact}
      />

      <CashoutCapsules />
    </>
  );
}
