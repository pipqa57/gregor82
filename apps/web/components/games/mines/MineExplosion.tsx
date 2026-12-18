"use client";

import {
  useMemo,
  useRef,
  type MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { serverClock } from "@/lib/network/clock";
import { sound } from "@/lib/audio/SoundEngine";

import {
  ParticleBurst,
} from "@/components/graphics/ParticleBurst";

const SHOCK_VERTEX = `
  varying vec2 vUv;

  void main() {
    vUv = uv;

    gl_Position =
      projectionMatrix *
      modelViewMatrix *
      vec4(position, 1.0);
  }
`;

const SHOCK_FRAGMENT = `
  varying vec2 vUv;

  uniform float uProgress;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;

    float d = length(p);

    float radius =
      0.05 + 0.90 *
      (1.0 - pow(1.0 - uProgress, 3.0));

    float width =
      mix(0.085, 0.016, uProgress);

    float ring =
      1.0 - smoothstep(
        0.0,
        width,
        abs(d - radius)
      );

    float inner =
      1.0 - smoothstep(
        0.0,
        0.23,
        abs(d - radius)
      );

    float fade = pow(
      1.0 - uProgress,
      1.5
    );

    vec3 color = mix(
      vec3(3.9, 0.045, 0.18),
      vec3(5.2, 1.25, 0.5),
      ring
    );

    gl_FragColor = vec4(
      color,
      (ring + inner * 0.24) * fade
    );
  }
`;

interface MineExplosionProps {
  cell: number;
  startsAt: number;

  impact: MutableRefObject<number>;
  shake: MutableRefObject<number>;
}

export function MineExplosion({
  cell,
  startsAt,
  impact,
  shake,
}: MineExplosionProps) {
  const light = useRef<THREE.PointLight>(null!);

  const shock = useRef<THREE.Mesh>(null!);

  const played = useRef(false);

  const uniforms = useMemo(
    () => ({
      uProgress: { value: 0 },
    }),
    [],
  );

  const explosionAt = startsAt + 150;

  const x = (cell % 5 - 2) * 1.12;

  const z =
    (Math.floor(cell / 5) - 2) * 1.12;

  useFrame(() => {
    const elapsed = serverClock.now() - explosionAt;

    if (elapsed < 0) {
      shock.current.visible = false;
      light.current.intensity = 0;

      return;
    }

    if (!played.current) {
      played.current = true;

      if (elapsed < 160) {
        sound.explosion();
      }
    }

    const progress = Math.min(1, elapsed / 850);

    shock.current.visible = progress < 1;

    uniforms.uProgress.value = progress;

    light.current.intensity =
      92 * Math.exp(-elapsed / 105);

    impact.current =
      Math.exp(-elapsed / 145);

    shake.current =
      0.145 * Math.exp(-elapsed / 200);
  }, -2);

  return (
    <group position={[x, 0.32, z]}>
      <pointLight
        ref={light}
        color="#ff294d"
        intensity={0}
        distance={8}
        decay={2}
      />

      <mesh
        ref={shock}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.12, 0]}
        visible={false}
      >
        <planeGeometry args={[10.5, 10.5]} />

        <shaderMaterial
          uniforms={uniforms}
          vertexShader={SHOCK_VERTEX}
          fragmentShader={SHOCK_FRAGMENT}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      <ParticleBurst
        startsAt={explosionAt}
        duration={1150}
        count={105}
        energy={5.2}
        gravity={7.8}
        seed={cell * 71 + 13}
        colors={[
          "#ff163a",
          "#ff7746",
          "#ffd48c",
          "#ff4263",
        ]}
      />

      <ParticleBurst
        startsAt={explosionAt + 45}
        duration={1450}
        count={42}
        energy={3.4}
        gravity={5.8}
        upward
        seed={cell + 963}
        colors={[
          "#ff365a",
          "#ffab63",
          "#ffffff",
        ]}
      />
    </group>
  );
}
