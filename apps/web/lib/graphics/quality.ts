export type GraphicsQuality =
  | "LOW"
  | "MEDIUM"
  | "HIGH";

export interface GraphicsProfile {
  quality: GraphicsQuality;

  maximumDpr: number;

  environmentResolution: number;

  reflectionResolution: number;

  bloom: boolean;

  chromaticAberration: boolean;

  transmission: boolean;

  particleScale: number;

  starScale: number;

  shadowResolution: number;
}

export const GRAPHICS_PROFILES: Record<
  GraphicsQuality,
  GraphicsProfile
> = {
  LOW: {
    quality: "LOW",

    maximumDpr: 1,

    environmentResolution: 128,

    reflectionResolution: 0,

    bloom: false,

    chromaticAberration: false,

    transmission: false,

    particleScale: 0.35,

    starScale: 0.42,

    shadowResolution: 0,
  },

  MEDIUM: {
    quality: "MEDIUM",

    maximumDpr: 1.25,

    environmentResolution: 256,

    reflectionResolution: 256,

    bloom: true,

    chromaticAberration: false,

    transmission: false,

    particleScale: 0.65,

    starScale: 0.7,

    shadowResolution: 512,
  },

  HIGH: {
    quality: "HIGH",

    maximumDpr: 1.65,

    environmentResolution: 256,

    reflectionResolution: 512,

    bloom: true,

    chromaticAberration: true,

    transmission: true,

    particleScale: 1,

    starScale: 1,

    shadowResolution: 1024,
  },
};

export function detectGraphicsQuality(): GraphicsQuality {
  if (typeof window === "undefined") {
    return "MEDIUM";
  }

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  const nav = navigator as Navigator & {
    deviceMemory?: number;
  };

  const cores = nav.hardwareConcurrency ?? 4;

  const memory = nav.deviceMemory ?? 4;

  const touch =
    window.matchMedia("(pointer: coarse)").matches;

  if (
    reducedMotion ||
    memory <= 2 ||
    cores <= 2
  ) {
    return "LOW";
  }

  if (
    touch ||
    memory <= 4 ||
    cores <= 4
  ) {
    return "MEDIUM";
  }

  return "HIGH";
}

export function scaledCount(
  count: number,
  quality: GraphicsQuality,
): number {
  return Math.max(
    1,
    Math.round(
      count *
        GRAPHICS_PROFILES[quality].particleScale,
    ),
  );
}
