import * as THREE from "three";

import {
  SLOT_STRIPS,
  type SlotSymbol,
} from "@orbit/shared";

const CELL = 256;
const HEIGHT = 320;

type Context = CanvasRenderingContext2D;

const COLORS: Record<
  SlotSymbol,
  readonly [string, string]
> = {
  CHERRY: ["#FF436F", "#85002D"],
  LEMON: ["#FFF16A", "#F19B00"],
  PLUM: ["#CE76FF", "#6010A2"],
  BELL: ["#FFE898", "#C77908"],
  BAR: ["#60F2FF", "#106FA0"],
  DIAMOND: ["#9BFFFF", "#1670FF"],
  SEVEN: ["#FF6A91", "#A0002A"],
  WILD: ["#FFF3AE", "#ED9800"],
  SCATTER: ["#FFF4B6", "#FF8400"],
};

function gradient(
  ctx: Context,
  top: string,
  bottom: string,
): CanvasGradient {
  const result = ctx.createLinearGradient(
    0,
    -100,
    0,
    100,
  );

  result.addColorStop(0, "#FFFFFF");
  result.addColorStop(0.15, top);
  result.addColorStop(0.65, bottom);
  result.addColorStop(1, top);

  return result;
}

function paint(
  ctx: Context,
  path: Path2D,
  top: string,
  bottom: string,
): void {
  ctx.save();

  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  ctx.shadowColor = top;
  ctx.shadowBlur = 18;

  ctx.fillStyle = gradient(ctx, top, bottom);

  ctx.fill(path);

  ctx.lineWidth = 5;
  ctx.strokeStyle = top;
  ctx.stroke(path);

  ctx.shadowBlur = 0;

  ctx.lineWidth = 1.8;
  ctx.strokeStyle = "rgba(255,255,255,.78)";
  ctx.stroke(path);

  ctx.restore();
}

function shine(
  ctx: Context,
  x: number,
  y: number,
  radius: number,
): void {
  ctx.save();

  const glow = ctx.createRadialGradient(
    x,
    y,
    0,
    x,
    y,
    radius,
  );

  glow.addColorStop(0, "rgba(255,255,255,.95)");
  glow.addColorStop(1, "rgba(255,255,255,0)");

  ctx.fillStyle = glow;

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function crystalFruit(
  ctx: Context,
  x: number,
  y: number,
  radius: number,
  colors: readonly [string, string],
): void {
  const path = new Path2D();

  path.arc(x, y, radius, 0, Math.PI * 2);

  paint(ctx, path, colors[0], colors[1]);

  shine(
    ctx,
    x - radius * 0.32,
    y - radius * 0.4,
    radius * 0.48,
  );
}

function leaf(
  ctx: Context,
  x: number,
  y: number,
  rotation: number,
): void {
  ctx.save();

  ctx.translate(x, y);
  ctx.rotate(rotation);

  const shape = new Path2D();

  shape.moveTo(0, 0);
  shape.bezierCurveTo(8, -34, 43, -35, 58, -15);
  shape.bezierCurveTo(36, 8, 17, 12, 0, 0);

  paint(ctx, shape, "#86FFB5", "#00764B");

  ctx.restore();
}

function drawCherry(ctx: Context): void {
  ctx.save();

  ctx.strokeStyle = "#5BFFAD";
  ctx.shadowColor = "#44FF94";
  ctx.shadowBlur = 12;
  ctx.lineWidth = 8;
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(-42, 20);
  ctx.quadraticCurveTo(-36, -60, 25, -90);
  ctx.quadraticCurveTo(55, -42, 42, 38);
  ctx.stroke();

  ctx.restore();

  leaf(ctx, 20, -82, -0.15);

  crystalFruit(ctx, -40, 29, 44, COLORS.CHERRY);
  crystalFruit(ctx, 39, 45, 44, COLORS.CHERRY);
}

function drawLemon(ctx: Context): void {
  ctx.save();

  ctx.rotate(-0.6);

  const path = new Path2D();

  path.moveTo(-100, 0);
  path.bezierCurveTo(-60, -95, 55, -90, 98, 0);
  path.bezierCurveTo(60, 95, -60, 90, -100, 0);

  paint(ctx, path, ...COLORS.LEMON);

  shine(ctx, -28, -29, 45);

  leaf(ctx, 64, -20, -0.35);

  ctx.restore();
}

function drawPlum(ctx: Context): void {
  crystalFruit(ctx, 0, 10, 76, COLORS.PLUM);

  leaf(ctx, -7, -60, -0.6);

  ctx.save();

  ctx.beginPath();
  ctx.moveTo(5, -58);
  ctx.bezierCurveTo(-28, -25, -15, 35, 14, 72);

  ctx.strokeStyle = "rgba(255,220,255,.42)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.restore();
}

function drawBell(ctx: Context): void {
  crystalFruit(ctx, 0, 69, 19, COLORS.BELL);

  const shape = new Path2D();

  shape.moveTo(-83, 56);
  shape.quadraticCurveTo(-54, 17, -52, -29);
  shape.bezierCurveTo(-49, -93, 49, -93, 52, -29);
  shape.quadraticCurveTo(54, 17, 83, 56);
  shape.closePath();

  paint(ctx, shape, ...COLORS.BELL);

  const rim = new Path2D();

  rim.roundRect(-88, 46, 176, 21, 10);

  paint(ctx, rim, "#FFF6B5", "#DE8900");

  shine(ctx, -22, -38, 28);
}

function drawDiamond(ctx: Context): void {
  const shape = new Path2D();

  shape.moveTo(-95, -32);
  shape.lineTo(-52, -83);
  shape.lineTo(52, -83);
  shape.lineTo(95, -32);
  shape.lineTo(0, 91);
  shape.closePath();

  paint(ctx, shape, ...COLORS.DIAMOND);

  ctx.save();

  ctx.strokeStyle = "#D9FFFF";
  ctx.lineWidth = 3;
  ctx.shadowColor = "#46EDFF";
  ctx.shadowBlur = 12;

  const edges = [
    [-95, -32, 95, -32],
    [-52, -83, -34, -32],
    [52, -83, 34, -32],
    [-34, -32, 0, 91],
    [34, -32, 0, 91],
    [-34, -32, 0, -83],
    [34, -32, 0, -83],
  ];

  for (const [x1, y1, x2, y2] of edges) {
    ctx.beginPath();
    ctx.moveTo(x1!, y1!);
    ctx.lineTo(x2!, y2!);
    ctx.stroke();
  }

  ctx.restore();

  shine(ctx, -48, -48, 39);
}

function drawTextSymbol(
  ctx: Context,
  text: string,
  symbol: SlotSymbol,
  size: number,
): void {
  const [top, bottom] = COLORS[symbol];

  ctx.save();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `1000 italic ${size}px Arial, sans-serif`;

  ctx.lineJoin = "round";

  ctx.shadowBlur = 25;
  ctx.shadowColor = top;

  ctx.strokeStyle = bottom;
  ctx.lineWidth = 13;

  ctx.strokeText(text, 0, 3, 220);

  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "#FFFBE9";

  ctx.strokeText(text, 0, 0, 220);

  ctx.fillStyle = gradient(ctx, top, bottom);
  ctx.fillText(text, 0, 0, 220);

  ctx.restore();
}

function drawBar(ctx: Context): void {
  const frame = new Path2D();

  frame.roundRect(-105, -56, 210, 112, 18);

  paint(ctx, frame, "#31E3FF", "#062148");

  ctx.save();

  ctx.fillStyle = "#071528";

  ctx.beginPath();
  ctx.roundRect(-95, -46, 190, 92, 12);
  ctx.fill();

  ctx.restore();

  drawTextSymbol(ctx, "BAR", "BAR", 75);
}

function drawScatter(ctx: Context): void {
  const star = new Path2D();

  for (let index = 0; index < 16; index++) {
    const angle = index * Math.PI / 8 - Math.PI / 2;

    const radius = index % 2 === 0 ? 102 : 59;

    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;

    if (index === 0) {
      star.moveTo(x, y);
    } else {
      star.lineTo(x, y);
    }
  }

  star.closePath();

  paint(ctx, star, ...COLORS.SCATTER);

  ctx.save();

  ctx.fillStyle = "#452100";

  ctx.beginPath();
  ctx.arc(0, 0, 53, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  drawTextSymbol(ctx, "BONUS", "SCATTER", 48);

  shine(ctx, -35, -50, 22);
}

function drawWild(ctx: Context): void {
  ctx.save();

  ctx.strokeStyle = "#FFD58B";
  ctx.shadowBlur = 14;
  ctx.shadowColor = "#FFB300";
  ctx.lineWidth = 6;

  ctx.beginPath();
  ctx.arc(0, 0, 93, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.arc(0, 0, 83, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();

  drawTextSymbol(ctx, "WILD", "WILD", 75);
}

export function drawSlotSymbol(
  ctx: Context,
  symbol: SlotSymbol,
): void {
  switch (symbol) {
    case "CHERRY":
      drawCherry(ctx);
      break;

    case "LEMON":
      drawLemon(ctx);
      break;

    case "PLUM":
      drawPlum(ctx);
      break;

    case "BELL":
      drawBell(ctx);
      break;

    case "BAR":
      drawBar(ctx);
      break;

    case "DIAMOND":
      drawDiamond(ctx);
      break;

    case "SEVEN":
      drawTextSymbol(ctx, "777", "SEVEN", 116);
      break;

    case "WILD":
      drawWild(ctx);
      break;

    case "SCATTER":
      drawScatter(ctx);
      break;
  }
}

export function createReelTexture(
  reel: number,
): THREE.CanvasTexture {
  const strip = SLOT_STRIPS[reel];

  if (!strip) {
    throw new RangeError("Неизвестный барабан");
  }

  const canvas = document.createElement("canvas");

  canvas.width = CELL * strip.length;
  canvas.height = HEIGHT;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Canvas 2D недоступен");
  }

  for (let index = 0; index < strip.length; index++) {
    ctx.save();

    ctx.translate(
      index * CELL + CELL / 2,
      HEIGHT / 2,
    );

    // После поворота цилиндра вокруг Z направление
    // текстурной оси U идёт по вертикали.
    ctx.rotate(-Math.PI / 2);

    const background = ctx.createLinearGradient(
      -160,
      0,
      160,
      0,
    );

    background.addColorStop(0, "#050B17");
    background.addColorStop(0.5, "#17233D");
    background.addColorStop(1, "#050B17");

    ctx.fillStyle = background;
    ctx.fillRect(-160, -128, 320, 256);

    ctx.strokeStyle = "rgba(118,214,255,.1)";
    ctx.lineWidth = 1;
    ctx.strokeRect(-156, -125, 312, 250);

    ctx.scale(1.05, 0.95);

    drawSlotSymbol(ctx, strip[index]!);

    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);

  texture.colorSpace = THREE.SRGBColorSpace;

  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;

  texture.magFilter = THREE.LinearFilter;

  texture.minFilter =
    THREE.LinearMipmapLinearFilter;

  texture.anisotropy = 4;
  texture.generateMipmaps = true;

  texture.needsUpdate = true;

  return texture;
}

export function createBrushedMetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");

  canvas.width = 512;
  canvas.height = 512;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Canvas 2D недоступен");
  }

  ctx.fillStyle = "#88919E";
  ctx.fillRect(0, 0, 512, 512);

  let seed = 32739;

  function random(): number {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;

    return seed / 4294967296;
  }

  for (let i = 0; i < 10500; i++) {
    const y = random() * 512;
    const x = random() * 512;

    ctx.strokeStyle =
      random() > 0.5
        ? `rgba(255,255,255,${random() * 0.07})`
        : `rgba(0,0,0,${random() * 0.08})`;

    ctx.lineWidth = random() * 0.8 + 0.15;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + random() * 115, y);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);

  texture.colorSpace = THREE.SRGBColorSpace;

  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;

  texture.repeat.set(3, 2);
  texture.anisotropy = 4;

  return texture;
}

export type SlotTextureQuality =
  | "LOW"
  | "MEDIUM"
  | "HIGH";

export function slotTextureScale(
  quality: SlotTextureQuality,
): number {
  switch (quality) {
    case "LOW":
      return 0.5;

    case "MEDIUM":
      return 0.75;

    case "HIGH":
      return 1;
  }
}
