import * as THREE from "three";

export function seededRandom(seed: number) {
  let value = seed >>> 0;

  return function random(): number {
    value += 0x6d2b79f5;

    let t = value;

    t = Math.imul(t ^ (t >>> 15), t | 1);

    t ^= t + Math.imul(
      t ^ (t >>> 7),
      t | 61,
    );

    return (
      ((t ^ (t >>> 14)) >>> 0) /
      4294967296
    );
  };
}

export function hashString(input: string): number {
  let hash = 2166136261;

  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

export function clamp01(value: number): number {
  return Math.max(
    0,
    Math.min(1, value),
  );
}

export function smoothstep(
  minimum: number,
  maximum: number,
  value: number,
): number {
  const t = clamp01(
    (value - minimum) /
    (maximum - minimum),
  );

  return t * t * (3 - 2 * t);
}

export function damp(
  current: number,
  target: number,
  lambda: number,
  delta: number,
): number {
  return THREE.MathUtils.damp(
    current,
    target,
    lambda,
    delta,
  );
}

export function createRadialTexture(
  size = 128,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");

  canvas.width = size;
  canvas.height = size;

  const context = canvas.getContext("2d")!;

  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    0,

    size / 2,
    size / 2,
    size / 2,
  );

  gradient.addColorStop(
    0,
    "rgba(255,255,255,1)",
  );

  gradient.addColorStop(
    0.18,
    "rgba(255,255,255,0.92)",
  );

  gradient.addColorStop(
    0.45,
    "rgba(255,255,255,0.4)",
  );

  gradient.addColorStop(
    1,
    "rgba(255,255,255,0)",
  );

  context.fillStyle = gradient;

  context.fillRect(
    0,
    0,
    size,
    size,
  );

  const texture = new THREE.CanvasTexture(
    canvas,
  );

  texture.colorSpace = THREE.SRGBColorSpace;

  return texture;
}
