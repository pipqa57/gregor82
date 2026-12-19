"use client";

import {
  useEffect,
  useMemo,
  useRef,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import { serverClock } from "@/lib/network/clock";

import {
  REEL_CENTER_Y,
  REEL_CENTER_Z,
  REEL_RADIUS,
  REEL_WIDTH,
  WINDOW_HALF_HEIGHT,
  reelX,
  stopAngle,
} from "./slotGeometry";

import {
  sampleReelAngle,
  type SlotMotionPlan,
} from "./slotMotion";

import { createReelTexture } from "./slotTextures";

interface SlotReelProps {
  reel: number;
  idleStop: number;

  plan: SlotMotionPlan | null;
  startsAt: number;
}

const vertexShader = `
  varying vec2 vUv;
  varying vec3 vWorldPosition;

  void main() {
    vUv = uv;

    vec4 worldPosition =
      modelMatrix * vec4(position, 1.0);

    vWorldPosition = worldPosition.xyz;

    gl_Position =
      projectionMatrix *
      viewMatrix *
      worldPosition;
  }
`;

const fragmentShader = `
  uniform sampler2D uMap;
  uniform float uMotion;
  uniform float uWindowY;
  uniform float uHalfHeight;

  varying vec2 vUv;
  varying vec3 vWorldPosition;

  void main() {
    float y =
      (vWorldPosition.y - uWindowY) /
      uHalfHeight;

    if (abs(y) > 1.0) {
      discard;
    }

    vec3 base = texture2D(uMap, vUv).rgb;

    if (uMotion > 0.01) {
      float blur = 0.011 * uMotion;

      vec3 moving =
        texture2D(
          uMap,
          vUv + vec2(blur, 0.0)
        ).rgb * 0.24;

      moving +=
        texture2D(
          uMap,
          vUv - vec2(blur, 0.0)
        ).rgb * 0.24;

      moving +=
        texture2D(
          uMap,
          vUv + vec2(blur * 0.5, 0.0)
        ).rgb * 0.16;

      moving +=
        texture2D(
          uMap,
          vUv - vec2(blur * 0.5, 0.0)
        ).rgb * 0.16;

      moving += base * 0.20;

      base = mix(base, moving, uMotion);
    }

    float rim =
      smoothstep(0.58, 1.0, abs(y));

    float centerLight =
      1.0 - smoothstep(0.0, 1.0, abs(y));

    float edge =
      smoothstep(0.38, 0.5, abs(vUv.y - 0.5));

    base *= 1.18 - rim * 0.54;
    base *= 1.0 - edge * 0.24;

    base +=
      vec3(0.016, 0.029, 0.052) *
      centerLight;

    float glass =
      exp(-pow((y - 0.78) * 14.0, 2.0));

    base += vec3(0.025, 0.039, 0.064) * glass;

    gl_FragColor = vec4(base, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function SlotReel({
  reel,
  idleStop,
  plan,
  startsAt,
}: SlotReelProps) {
  const mesh = useRef<THREE.Mesh>(null);

  const lastAngle = useRef<number | null>(null);

  const texture = useMemo(
    () => createReelTexture(reel),
    [reel],
  );

  const geometry = useMemo(() => {
    const cylinder = new THREE.CylinderGeometry(
      REEL_RADIUS,
      REEL_RADIUS,
      REEL_WIDTH,
      128,
      1,
      true,
    );

    // Переносим ось барабана с Y на X.
    cylinder.rotateZ(Math.PI / 2);

    return cylinder;
  }, []);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,

      uniforms: {
        uMap: { value: texture },
        uMotion: { value: 0 },

        uWindowY: {
          value: REEL_CENTER_Y,
        },

        uHalfHeight: {
          value: WINDOW_HALF_HEIGHT,
        },
      },

      side: THREE.FrontSide,

      transparent: false,

      depthTest: true,
      depthWrite: true,
    });
  }, [texture]);

  useEffect(() => {
    return () => {
      texture.dispose();
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material, texture]);

  useFrame((_, delta) => {
    const object = mesh.current;

    if (!object) return;

    const elapsed = Math.max(
      0,
      serverClock.now() - startsAt,
    );

    const angle = plan
      ? sampleReelAngle(plan, reel, elapsed)
      : stopAngle(idleStop);

    const previous = lastAngle.current;

    const distance = previous === null
      ? 0
      : Math.atan2(
          Math.sin(angle - previous),
          Math.cos(angle - previous),
        );

    const velocity =
      Math.abs(distance) / Math.max(0.001, delta);

    const motion =
      plan && elapsed < plan.stopTimes[reel]!
        ? Math.min(1, velocity / 18)
        : 0;

    material.uniforms.uMotion!.value = motion;

    object.rotation.x = angle;

    lastAngle.current = angle;
  });

  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      position={[
        reelX(reel),
        REEL_CENTER_Y,
        REEL_CENTER_Z,
      ]}
      rotation={[stopAngle(idleStop), 0, 0]}
      dispose={null}
    />
  );
}
