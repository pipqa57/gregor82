"use client";

import {
  useEffect,

  useMemo,

  useRef,

  type RefObject,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

interface ProjectionMeasurement {
  left: number;

  top: number;

  right: number;

  bottom: number;

  timestamp: number;

  visible: boolean;
}

declare global {
  interface Window {
    __ORBIT_CRASH_ROCKET__?:
      ProjectionMeasurement;
  }
}

interface CrashProjectionProbeProps {
  rocket: RefObject<THREE.Group | null>;
}

export function CrashProjectionProbe({
  rocket,
}: CrashProjectionProbeProps) {
  const box = useMemo(
    () => new THREE.Box3(),

    [],
  );

  const point = useMemo(
    () => new THREE.Vector3(),

    [],
  );

  const previous = useRef(0);

  useEffect(() => {
    return () => {
      delete window.__ORBIT_CRASH_ROCKET__;
    };
  }, []);

  useFrame(({ camera, gl }) => {
    if (
      process.env.NEXT_PUBLIC_QA !== "true"
    ) {
      return;
    }

    const now = performance.now();

    if (now - previous.current < 100) {
      return;
    }

    previous.current = now;

    const model = rocket.current;

    if (!model || !model.visible) {
      delete window.__ORBIT_CRASH_ROCKET__;

      return;
    }

    camera.updateMatrixWorld();

    box.setFromObject(model);

    if (box.isEmpty()) return;

    const rect =
      gl.domElement.getBoundingClientRect();

    let left = Infinity;

    let top = Infinity;

    let right = -Infinity;

    let bottom = -Infinity;

    for (let i = 0; i < 8; i++) {
      point.set(
        i & 1 ? box.max.x : box.min.x,

        i & 2 ? box.max.y : box.min.y,

        i & 4 ? box.max.z : box.min.z,
      );

      point.project(camera);

      const x =
        rect.left +
        (point.x + 1) *
          rect.width *
          0.5;

      const y =
        rect.top +
        (1 - point.y) *
          rect.height *
          0.5;

      left = Math.min(left, x);

      top = Math.min(top, y);

      right = Math.max(right, x);

      bottom = Math.max(bottom, y);
    }

    window.__ORBIT_CRASH_ROCKET__ = {
      left,

      top,

      right,

      bottom,

      timestamp: now,

      visible: true,
    };
  });

  return null;
}
