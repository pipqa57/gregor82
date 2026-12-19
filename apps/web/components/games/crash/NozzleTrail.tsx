"use client";

import {
  useEffect,
  useMemo,
  useRef,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import {
  createKinematics,

  sampleRocketFlight,
} from "./flightMath";

import type {
  FlightRenderFrame,
} from "./flightFrame";

import {
  TRAIL_FRAGMENT,

  TRAIL_VERTEX,
} from "./trailShaders";

const SEGMENTS = 144;

function createTrailGeometry() {
  const geometry = new THREE.BufferGeometry();

  const vertices = SEGMENTS * 2;

  const positions =
    new Float32Array(vertices * 3);

  const uv =
    new Float32Array(vertices * 2);

  const indices =
    new Uint16Array((SEGMENTS - 1) * 6);

  for (let i = 0; i < SEGMENTS; i++) {
    const u = i / (SEGMENTS - 1);

    uv[i * 4] = 0;

    uv[i * 4 + 1] = u;

    uv[i * 4 + 2] = 1;

    uv[i * 4 + 3] = u;

    if (i === SEGMENTS - 1) {
      continue;
    }

    const left = i * 2;

    const index = i * 6;

    indices[index] = left;

    indices[index + 1] = left + 1;

    indices[index + 2] = left + 2;

    indices[index + 3] = left + 1;

    indices[index + 4] = left + 3;

    indices[index + 5] = left + 2;
  }

  const positionAttribute =
    new THREE.BufferAttribute(
      positions,

      3,
    );

  positionAttribute.setUsage(
    THREE.DynamicDrawUsage,
  );

  geometry.setAttribute(
    "position",

    positionAttribute,
  );

  geometry.setAttribute(
    "uv",

    new THREE.BufferAttribute(
      uv,

      2,
    ),
  );

  geometry.setIndex(
    new THREE.BufferAttribute(
      indices,

      1,
    ),
  );

  return geometry;
}

interface NozzleTrailProps {
  frame: FlightRenderFrame;
}

export function NozzleTrail({
  frame,
}: NozzleTrailProps) {
  const mesh = useRef<THREE.Mesh>(null!);

  const geometry = useMemo(
    createTrailGeometry,

    [],
  );

  const historicalPose = useMemo(
    createKinematics,

    [],
  );

  const side = useMemo(
    () => new THREE.Vector3(),

    [],
  );

  const view = useMemo(
    () => new THREE.Vector3(),

    [],
  );

  const center = useMemo(
    () => new THREE.Vector3(),

    [],
  );

  const lastSide = useMemo(
    () => new THREE.Vector3(1, 0, 0),

    [],
  );

  const uniforms = useMemo(
    () => ({
      uTime: {
        value: 0,
      },

      uHeat: {
        value: 0,
      },

      uOpacity: {
        value: 1,
      },
    }),

    [],
  );

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useFrame(({ camera, clock }) => {
    const current = mesh.current;

    const flying = frame.phase === "FLYING";

    const fading =
      frame.phase === "CRASHED" &&
      frame.explosionAge < 1.25;

    current.visible =
      frame.initialized &&
      (flying || fading) &&
      frame.elapsedSeconds > 0.03;

    if (!current.visible) return;

    const elapsed = frame.elapsedSeconds;

    const multiplier =
      frame.multiplierX100 / 100;

    const speedHeat =
      THREE.MathUtils.smoothstep(
        multiplier,

        1.5,

        4.8,
      );

    /*
     * При увеличении скорости уменьшаем
     * временную длину следа, чтобы не растягивать
     * его на чрезмерно большую область мира.
     */

    const historyDuration = Math.min(
      elapsed,

      Math.max(
        0.65,

        Math.min(
          6.5,

          32 / Math.max(1, frame.pose.speed),
        ),
      ),
    );

    const positions = geometry.getAttribute(
      "position",
    ) as THREE.BufferAttribute;

    lastSide.set(1, 0, 0);

    for (let i = 0; i < SEGMENTS; i++) {
      const u = i / (SEGMENTS - 1);

      const previousTime = Math.max(
        0,

        elapsed - historyDuration * u,
      );

      sampleRocketFlight(
        previousTime,

        historicalPose,
      );

      if (i === 0) {
        center.copy(frame.nozzleWorld);
      } else {
        center.copy(
          historicalPose.nozzle,
        );
      }

      view
        .subVectors(camera.position, center)
        .normalize();

      side.crossVectors(
        historicalPose.tangent,

        view,
      );

      if (side.lengthSq() < 0.000001) {
        side.copy(lastSide);
      } else {
        side.normalize();
      }

      if (side.dot(lastSide) < 0) {
        side.multiplyScalar(-1);
      }

      lastSide.copy(side);

      const width =
        (0.17 + speedHeat * 0.11) *
        (
          0.6 +
          Math.sin(u * Math.PI) * 0.68
        ) *
        (1 - u * 0.84);

      const index = i * 2;

      positions.setXYZ(
        index,

        center.x - side.x * width,

        center.y - side.y * width,

        center.z - side.z * width,
      );

      positions.setXYZ(
        index + 1,

        center.x + side.x * width,

        center.y + side.y * width,

        center.z + side.z * width,
      );
    }

    positions.needsUpdate = true;

    uniforms.uTime.value =
      clock.elapsedTime;

    uniforms.uHeat.value = speedHeat;

    uniforms.uOpacity.value = flying
      ? 1
      : Math.max(
          0,

          1 - frame.explosionAge / 1.25,
        ) ** 2;
  }, -4);

  return (
    <mesh
      ref={mesh}

      geometry={geometry}

      visible={false}

      frustumCulled={false}

      renderOrder={2}
    >
      <shaderMaterial
        uniforms={uniforms}

        vertexShader={TRAIL_VERTEX}

        fragmentShader={TRAIL_FRAGMENT}

        transparent

        depthWrite={false}

        toneMapped={false}

        blending={THREE.AdditiveBlending}

        side={THREE.DoubleSide}
      />
    </mesh>
  );
}
