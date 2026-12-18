"use client";

import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

import { StudioEnvironment } from "./StudioEnvironment";

interface GameStudioProps {
  accent?: string;
  warm?: boolean;
}

export function GameStudio({
  accent = "#55e8ff",
  warm = false,
}: GameStudioProps) {
  return (
    <>
      <StudioEnvironment warm={warm} />

      <ambientLight intensity={0.32} />

      <directionalLight
        position={[-5, 8, 7]}
        intensity={2.3}
        color="#e6eeff"
      />

      <directionalLight
        position={[6, 3, -5]}
        intensity={1.8}
        color="#8985ff"
      />

      <pointLight
        position={[-4, 1, 3]}
        intensity={22}
        distance={15}
        decay={2}
        color={accent}
      />

      <pointLight
        position={[4, -2, 4]}
        intensity={16}
        distance={12}
        decay={2}
        color={warm ? "#ffb668" : "#9865ff"}
      />
    </>
  );
}

interface FitCameraProps {
  width: number;
  height: number;
  elevation?: number;
  targetY?: number;
  padding?: number;
}

export function FitCamera({
  width,
  height,
  elevation = 0,
  targetY = 0,
  padding = 1.12,
}: FitCameraProps) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);

  useLayoutEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) {
      return;
    }

    const aspect = size.width / Math.max(1, size.height);

    const halfFov = THREE.MathUtils.degToRad(camera.fov * 0.5);

    const distance =
      Math.max(height * 0.5, width / (2 * aspect)) /
      Math.tan(halfFov);

    const radius = distance * padding;

    camera.position.set(
      0,
      targetY + Math.sin(elevation) * radius,
      Math.cos(elevation) * radius,
    );

    camera.lookAt(0, targetY, 0);
    camera.updateProjectionMatrix();
  }, [
    camera,
    size.width,
    size.height,
    width,
    height,
    elevation,
    targetY,
    padding,
  ]);

  return null;
}
