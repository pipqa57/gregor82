"use client";

import {
  useRef,
} from "react";

import {
  SpatialCanvas,
} from "@/components/graphics/SpatialCanvas";

import { CrashScene } from "./CrashScene";

import { CrashHUD } from "./CrashHUD";

import { CrashControls } from "./CrashControls";

import { useOrbit } from "@/stores/orbit";

function CrashFallback() {
  const crash = useOrbit(
    (state) => state.crash,
  );

  if (!crash) {
    return null;
  }

  return (
    <div className="mt-20 text-center">
      <p className="text-sm text-white/45">
        Текстовый режим раунда
      </p>

      <p className="numeric mt-3 text-white/55">
        {crash.roundId.slice(0, 12)}
      </p>
    </div>
  );
}

export function CrashGame() {
  const impact = useRef(0);

  return (
    <div className="space-y-4">
      <div className="glass orbit-stage bg-[#070A14]">
        <SpatialCanvas
          impact={impact}
          camera={{
            position: [0, 3.7, 9.5],
            fov: 45,
          }}
          fallback={<CrashFallback />}
        >
          <CrashScene impact={impact} />
        </SpatialCanvas>

        <CrashHUD />

        <div className="pointer-events-none absolute bottom-4 left-5 z-10">
          <span className="eyebrow text-white/35">
            ORBITAL ASCENT · LIVE
          </span>
        </div>
      </div>

      <CrashControls />
    </div>
  );
}
