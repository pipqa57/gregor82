"use client";

import { useEffect, useRef } from "react";

import { useFrame } from "@react-three/fiber";

import { useGraphics } from "@/stores/graphics";

import {
  publishGraphicsReport,
} from "@/lib/graphics/performance";

export function GraphicsMonitor() {
  const samples = useRef(new Float32Array(180));

  const index = useRef(0);

  const lastDowngrade = useRef(0);

  const poorWindows = useRef(0);

  const initialize = useGraphics(
    (state) => state.initialize,
  );

  const decreaseQuality = useGraphics(
    (state) => state.decreaseQuality,
  );

  useEffect(() => {
    initialize();

    return () => {
      delete window.__ORBIT_GRAPHICS__;
    };
  }, [initialize]);

  useFrame(({ gl }, delta) => {
    if (
      document.visibilityState !== "visible" ||
      delta <= 0 ||
      delta > 0.25
    ) {
      return;
    }

    samples.current[index.current++] =
      delta * 1000;

    if (index.current < samples.current.length) {
      return;
    }

    const timings = Array.from(samples.current);

    let total = 0;

    for (const value of timings) {
      total += value;
    }

    timings.sort((a, b) => a - b);

    const average =
      total / timings.length;

    const p95 =
      timings[
        Math.floor(timings.length * 0.95)
      ];

    const averageFps = 1000 / average;

    publishGraphicsReport({
      averageFps,

      p95FrameMs: p95,

      drawCalls: gl.info.render.calls,

      triangles: gl.info.render.triangles,

      geometries: gl.info.memory.geometries,

      textures: gl.info.memory.textures,

      sampledFrames: timings.length,

      capturedAt: performance.now(),
    });

    if (
      averageFps < 42 ||
      p95 > 34
    ) {
      poorWindows.current++;
    } else {
      poorWindows.current = 0;
    }

    const now = performance.now();

    if (
      poorWindows.current >= 2 &&
      now - lastDowngrade.current > 12000
    ) {
      decreaseQuality();

      poorWindows.current = 0;

      lastDowngrade.current = now;
    }

    index.current = 0;
  });

  return null;
}
