"use client";

import {
  useMemo,
  useRef,
} from "react";

import {
  useFrame,
  useThree,
} from "@react-three/fiber";

import * as THREE from "three";

import { usePreferences } from "@/stores/preferences";

import {
  FLIGHT_CONFIG,
} from "./flightMath";

import {
  createCameraComposition,

  calculateCameraComposition,
} from "./cameraMath";

import type {
  FlightRenderFrame,
} from "./flightFrame";

interface CinematicCameraProps {
  frame: FlightRenderFrame;
}

export function CinematicCamera({
  frame,
}: CinematicCameraProps) {
  const camera = useThree(
    (state) => state.camera,
  );

  const size = useThree(
    (state) => state.size,
  );

  const reducedEffects = usePreferences(
    (state) => state.reducedEffects,
  );

  const composition = useMemo(
    createCameraComposition,

    [],
  );

  const currentFov = useRef<number>(
    FLIGHT_CONFIG.minimumFov,
  );

  const currentDistance = useRef<number>(
    FLIGHT_CONFIG.minimumDistance,
  );

  const initialized = useRef(false);

  const previousRound = useRef("");

  const lastTarget = useMemo(
    () => new THREE.Vector3(),

    [],
  );

  const target = useMemo(
    () => new THREE.Vector3(),

    [],
  );

  const desired = useMemo(
    () => new THREE.Vector3(),

    [],
  );

  useFrame(({ clock }, delta) => {
    if (
      !frame.initialized ||
      !(camera instanceof THREE.PerspectiveCamera)
    ) {
      return;
    }

    const dt = Math.min(
      delta,

      0.05,
    );

    const aspect =
      size.width /
      Math.max(1, size.height);

    const position = frame.pose.position;

    const multiplier =
      frame.multiplierX100 / 100;

    const elapsed = frame.elapsedSeconds;

    const speedProgress = THREE.MathUtils.smoothstep(
      Math.log2(Math.max(1, multiplier)),

      0,

      3.5,
    );

    const framingProgress = THREE.MathUtils.smoothstep(
      elapsed,

      0.12,

      3.2,
    );

    const desiredFov =
      THREE.MathUtils.lerp(
        FLIGHT_CONFIG.minimumFov,

        FLIGHT_CONFIG.maximumFov,

        speedProgress,
      );

    const desiredDistance =
      THREE.MathUtils.lerp(
        FLIGHT_CONFIG.minimumDistance,

        FLIGHT_CONFIG.maximumDistance,

        speedProgress,
      );

    const newRound =
      previousRound.current !== frame.roundId;

    if (!initialized.current || newRound) {
      currentFov.current = desiredFov;

      currentDistance.current = desiredDistance;

      previousRound.current = frame.roundId;
    } else {
      currentFov.current = THREE.MathUtils.damp(
        currentFov.current,

        desiredFov,

        3.1,

        dt,
      );

      currentDistance.current =
        THREE.MathUtils.damp(
          currentDistance.current,

          desiredDistance,

          2.8,

          dt,
        );
    }

    calculateCameraComposition(
      aspect,

      currentFov.current,

      currentDistance.current,

      framingProgress,

      composition,
    );

    desired.set(
      position.x - composition.offsetX,

      position.y + composition.offsetY,

      position.z,
    );

    if (!initialized.current || newRound) {
      target.copy(desired);

      initialized.current = true;
    } else {
      const lambda =
        7.5 + speedProgress * 3.5;

      target.x = THREE.MathUtils.damp(
        target.x,

        desired.x,

        lambda,

        dt,
      );

      target.y = THREE.MathUtils.damp(
        target.y,

        desired.y,

        lambda,

        dt,
      );

      target.z = desired.z;
    }

    /*
     * Ограничиваем инерцию камеры.
     * При высоком множителе аппарат не должен
     * уходить за правый или верхний край Canvas.
     */

    const maxLagX =
      composition.visibleWidth * 0.035;

    const maxLagY =
      composition.visibleHeight * 0.032;

    target.x = THREE.MathUtils.clamp(
      target.x,

      desired.x - maxLagX,

      desired.x + maxLagX,
    );

    target.y = THREE.MathUtils.clamp(
      target.y,

      desired.y - maxLagY,

      desired.y + maxLagY,
    );

    lastTarget.copy(target);

    const time = clock.elapsedTime;

    const flightShake =
      frame.isFlying && !reducedEffects
        ? THREE.MathUtils.smoothstep(
            multiplier,

            5,

            28,
          ) * 0.014
        : 0;

    const explosionShake =
      frame.phase === "CRASHED" && !reducedEffects
        ? frame.explosionPower * 0.21
        : 0;

    const shake =
      flightShake + explosionShake;

    const shakeX =
      (
        Math.sin(time * 49.7) +
        Math.sin(time * 81.3) * 0.4
      ) * shake;

    const shakeY =
      (
        Math.cos(time * 57.1) +
        Math.sin(time * 103.7) * 0.32
      ) * shake;

    camera.position.set(
      lastTarget.x + shakeX,

      lastTarget.y + shakeY,

      lastTarget.z + composition.distance,
    );

    camera.lookAt(
      lastTarget.x,

      lastTarget.y,

      lastTarget.z,
    );

    if (
      Math.abs(
        camera.fov - currentFov.current,
      ) > 0.01
    ) {
      camera.fov = currentFov.current;

      camera.updateProjectionMatrix();
    }
  }, -6);

  return null;
}
