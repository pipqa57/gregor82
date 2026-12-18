import * as THREE from "three";

import {
  EUROPEAN_WHEEL,
  RED_NUMBERS,
} from "@orbit/shared";

import {
  seededRandom,
} from "@/lib/graphics/procedural";

function fract(value: number): number {
  return value - Math.floor(value);
}

function periodicNoise(
  x: number,
  y: number,
): number {
  return (
    Math.sin(
      x * Math.PI * 2 * 3 +
      Math.sin(y * 4.1),
    ) * 0.45 +

    Math.sin(
      x * Math.PI * 2 * 7 +
      y * 4.8,
    ) * 0.27 +

    Math.cos(
      x * Math.PI * 2 * 13 -
      y * 8.7,
    ) * 0.17 +

    Math.sin(
      x * Math.PI * 2 * 27 +
      y * 13.1,
    ) * 0.08
  );
}

function createCanvas(
  width: number,
  height: number,
) {
  const canvas =
    document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  return canvas;
}

function textureFromCanvas(
  canvas: HTMLCanvasElement,
  color = false,
): THREE.CanvasTexture {
  const texture =
    new THREE.CanvasTexture(canvas);

  texture.wrapS = THREE.RepeatWrapping;

  texture.wrapT = THREE.RepeatWrapping;

  texture.anisotropy = 8;

  texture.colorSpace = color
    ? THREE.SRGBColorSpace
    : THREE.NoColorSpace;

  texture.needsUpdate = true;

  return texture;
}

export function createWalnutTextures() {
  const width = 1024;
  const height = 384;

  const color = createCanvas(width, height);

  const bump = createCanvas(width, height);

  const roughness = createCanvas(
    width,
    height,
  );

  const colorContext =
    color.getContext("2d")!;

  const bumpContext =
    bump.getContext("2d")!;

  const roughnessContext =
    roughness.getContext("2d")!;

  const colorData =
    colorContext.createImageData(
      width,
      height,
    );

  const bumpData =
    bumpContext.createImageData(
      width,
      height,
    );

  const roughnessData =
    roughnessContext.createImageData(
      width,
      height,
    );

  const random = seededRandom(18851);

  for (let y = 0; y < height; y++) {
    const v = y / height;

    for (let x = 0; x < width; x++) {
      const u = x / width;

      const index = (y * width + x) * 4;

      const warp =
        periodicNoise(u, v * 3.1) *
        0.075;

      const fineWarp =
        periodicNoise(
          u,
          v * 19.2,
        ) * 0.009;

      const grainCoordinate =
        v +
        warp +
        fineWarp;

      const rings = Math.sin(
        grainCoordinate *
        Math.PI *
        2 *
        33,
      );

      const fibers = Math.sin(
        (
          grainCoordinate +
          Math.sin(
            u * Math.PI * 2 * 5,
          ) * 0.006
        ) *
        Math.PI *
        2 *
        119,
      );

      const pores = Math.pow(
        Math.max(
          0,
          fibers,
        ),

        9,
      );

      const dust =
        (random() - 0.5) * 0.065;

      const grain =
        0.55 +
        rings * 0.13 +
        fibers * 0.06 -
        pores * 0.12 +
        dust +
        periodicNoise(u, v * 7) *
        0.08;

      colorData.data[index] =
        38 + grain * 106;

      colorData.data[index + 1] =
        13 + grain * 43;

      colorData.data[index + 2] =
        9 + grain * 26;

      colorData.data[index + 3] = 255;

      const bumpValue =
        127 +
        rings * 12 +
        fibers * 18 -
        pores * 30;

      const roughnessValue =
        115 +
        (1 - grain) * 48 +
        fract(u * 127) * 3;

      for (let channel = 0; channel < 3; channel++) {
        bumpData.data[index + channel] =
          bumpValue;

        roughnessData.data[index + channel] =
          roughnessValue;
      }

      bumpData.data[index + 3] = 255;

      roughnessData.data[index + 3] = 255;
    }
  }

  colorContext.putImageData(
    colorData,
    0,
    0,
  );

  bumpContext.putImageData(
    bumpData,
    0,
    0,
  );

  roughnessContext.putImageData(
    roughnessData,
    0,
    0,
  );

  return {
    map: textureFromCanvas(
      color,
      true,
    ),

    bumpMap: textureFromCanvas(bump),

    roughnessMap:
      textureFromCanvas(roughness),
  };
}

export function createNumberAtlas() {
  const cellWidth = 104;

  const cellHeight = 128;

  const canvas = createCanvas(
    cellWidth * EUROPEAN_WHEEL.length,

    cellHeight,
  );

  const context =
    canvas.getContext("2d")!;

  context.textAlign = "center";

  context.textBaseline = "middle";

  context.font =
    "600 59px Georgia, serif";

  EUROPEAN_WHEEL.forEach(
    (number, index) => {
      const x = index * cellWidth;

      const red =
        RED_NUMBERS.has(number);

      const background =
        number === 0
          ? "#0A7451"
          : red
            ? "#A1192A"
            : "#11131C";

      context.fillStyle = background;

      context.fillRect(
        x,
        0,
        cellWidth,
        cellHeight,
      );

      const gradient =
        context.createLinearGradient(
          0,
          0,
          0,
          cellHeight,
        );

      gradient.addColorStop(
        0,
        "rgba(255,255,255,0.18)",
      );

      gradient.addColorStop(
        0.53,
        "rgba(255,255,255,0)",
      );

      gradient.addColorStop(
        1,
        "rgba(0,0,0,0.22)",
      );

      context.fillStyle = gradient;

      context.fillRect(
        x,
        0,
        cellWidth,
        cellHeight,
      );

      context.strokeStyle =
        "rgba(255,219,151,0.75)";

      context.lineWidth = 2;

      context.strokeRect(
        x + 1,
        1,
        cellWidth - 2,
        cellHeight - 2,
      );

      context.fillStyle = "#FFF4D8";

      context.shadowColor =
        "rgba(0,0,0,0.75)";

      context.shadowBlur = 3;

      context.fillText(
        String(number),

        x + cellWidth / 2,

        cellHeight / 2 + 3,
      );

      context.shadowBlur = 0;
    },
  );

  const texture =
    new THREE.CanvasTexture(canvas);

  texture.colorSpace =
    THREE.SRGBColorSpace;

  texture.anisotropy = 8;

  texture.wrapS =
    THREE.ClampToEdgeWrapping;

  return texture;
}
