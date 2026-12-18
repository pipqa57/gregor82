"use client";

import {
  useMemo,
  type MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";

import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  Vignette,
} from "@react-three/postprocessing";

import { Vector2 } from "three";

import {
  usePreferences,
} from "@/stores/preferences";

interface SpatialEffectsProps {
  impact?: MutableRefObject<number>;
}

export function SpatialEffects({
  impact,
}: SpatialEffectsProps) {
  const reduced = usePreferences(
    (state) => state.reducedEffects,
  );

  const offset = useMemo(
    () => new Vector2(0, 0),
    [],
  );

  useFrame(() => {
    const strength = Math.max(
      0,
      Math.min(1, impact?.current ?? 0),
    );

    offset.set(
      strength * 0.0035,
      strength * 0.0011,
    );
  });

  if (reduced) {
    return null;
  }

  return (
    <EffectComposer
      multisampling={0}
      enableNormalPass={false}
    >
      <Bloom
        mipmapBlur
        intensity={0.82}
        luminanceThreshold={1.05}
        luminanceSmoothing={0.28}
        radius={0.65}
      />

      <Vignette
        eskil={false}
        offset={0.24}
        darkness={0.48}
      />

      <ChromaticAberration
        offset={offset}
        radialModulation={false}
        modulationOffset={0}
      />
    </EffectComposer>
  );
}
