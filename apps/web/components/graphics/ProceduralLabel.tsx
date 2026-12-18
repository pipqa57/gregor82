"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";

interface ProceduralLabelProps {
  text: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  width?: number;
  height?: number;
  color?: string;
  glow?: string;
  opacity?: number;
}

export function ProceduralLabel({
  text,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 1,
  height = 0.32,
  color = "#ffffff",
  glow = "#55e8ff",
  opacity = 1,
}: ProceduralLabelProps) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");

    canvas.width = 512;
    canvas.height = 160;

    const ctx = canvas.getContext("2d");

    if (!ctx) {
      throw new Error("Canvas 2D недоступен");
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.font =
      '800 94px "Geist Mono", ui-monospace, monospace';

    ctx.shadowColor = glow;
    ctx.shadowBlur = 18;

    ctx.fillStyle = color;

    ctx.fillText(
      text,
      canvas.width / 2,
      canvas.height / 2 + 4,
      canvas.width - 30,
    );

    ctx.shadowBlur = 0;

    ctx.fillText(
      text,
      canvas.width / 2,
      canvas.height / 2 + 4,
      canvas.width - 30,
    );

    const map = new THREE.CanvasTexture(canvas);

    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;

    return map;
  }, [text, color, glow]);

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[width, height]} />

      <meshBasicMaterial
        map={texture}
        transparent
        opacity={opacity}
        depthWrite={false}
        toneMapped={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}
