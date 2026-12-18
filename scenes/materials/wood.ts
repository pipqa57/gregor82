import * as THREE from "three";

export interface WoodTextures {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  dispose: () => void;
}

function fract(value: number) {
  return value - Math.floor(value);
}

function random2(x: number, y: number) {
  return fract(
    Math.sin(x * 127.1 + y * 311.7) *
    43758.5453123
  );
}

function smooth(value: number) {
  return value * value * (3 - 2 * value);
}

function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);

  const fx = smooth(x - ix);
  const fy = smooth(y - iy);

  const a = random2(ix, iy);
  const b = random2(ix + 1, iy);
  const c = random2(ix, iy + 1);
  const d = random2(ix + 1, iy + 1);

  const top = a + (b - a) * fx;
  const bottom = c + (d - c) * fx;

  return top + (bottom - top) * fy;
}

function fbm(x: number, y: number) {
  let value = 0;
  let amplitude = 0.5;

  for (let i = 0; i < 4; i++) {
    value += amplitude * noise(x, y);

    x *= 2.03;
    y *= 2.03;

    amplitude *= 0.5;
  }

  return value;
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas 2D недоступен");
  }

  return {
    canvas,
    context,
    image: context.createImageData(width, height)
  };
}

function texture(canvas: HTMLCanvasElement) {
  const result = new THREE.CanvasTexture(canvas);

  result.wrapS = THREE.RepeatWrapping;
  result.wrapT = THREE.RepeatWrapping;

  result.anisotropy = 8;

  result.minFilter = THREE.LinearMipmapLinearFilter;
  result.magFilter = THREE.LinearFilter;

  return result;
}

export function createWoodTextures(
  width = 1024,
  height = 256
): WoodTextures {
  const colorCanvas = makeCanvas(width, height);
  const bumpCanvas = makeCanvas(width, height);
  const roughnessCanvas = makeCanvas(width, height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const v = y / height;

      const angle = u * Math.PI * 2;

      const periodicX = Math.cos(angle);
      const periodicY = Math.sin(angle);

      const distortion = fbm(
        periodicX * 2.1 + v * 3,
        periodicY * 2.1 + v * 5
      );

      const rings = Math.sin(
        v * 120 +
        distortion * 8 +
        Math.sin(angle * 3) * 2.1
      );

      const fibers = noise(
        periodicX * 12 + v * 145,
        periodicY * 12 + v * 390
      );

      const fine = noise(
        periodicX * 60 + v * 950,
        periodicY * 60 + v * 720
      );

      const grain =
        rings * 0.19 +
        fibers * 0.29 +
        fine * 0.08 +
        distortion * 0.4;

      const depth = THREE.MathUtils.clamp(
        grain,
        0,
        1
      );

      const i = (y * width + x) * 4;

      const color = colorCanvas.image.data;

      color[i] = 44 + depth * 100;
      color[i + 1] = 16 + depth * 55;
      color[i + 2] = 10 + depth * 26;
      color[i + 3] = 255;

      const bump = bumpCanvas.image.data;

      const elevation =
        100 +
        rings * 14 +
        fibers * 30 +
        fine * 15;

      bump[i] = elevation;
      bump[i + 1] = elevation;
      bump[i + 2] = elevation;
      bump[i + 3] = 255;

      const roughness = roughnessCanvas.image.data;

      const rough = 145 + fibers * 55;

      roughness[i] = rough;
      roughness[i + 1] = rough;
      roughness[i + 2] = rough;
      roughness[i + 3] = 255;
    }
  }

  colorCanvas.context.putImageData(
    colorCanvas.image,
    0,
    0
  );

  bumpCanvas.context.putImageData(
    bumpCanvas.image,
    0,
    0
  );

  roughnessCanvas.context.putImageData(
    roughnessCanvas.image,
    0,
    0
  );

  const color = texture(colorCanvas.canvas);
  const bump = texture(bumpCanvas.canvas);
  const roughness = texture(roughnessCanvas.canvas);

  color.colorSpace = THREE.SRGBColorSpace;

  return {
    color,
    bump,
    roughness,

    dispose() {
      color.dispose();
      bump.dispose();
      roughness.dispose();
    }
  };
}
