"use client";

import {
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";

import {
  useFrame,
  useThree,
} from "@react-three/fiber";

import * as THREE from "three";

import type {
  SlotsResult,
  SlotStops,
} from "@orbit/shared";

import { serverClock } from "@/lib/network/clock";

import {
  StudioEnvironment,
} from "@/components/graphics/StudioEnvironment";

import {
  PresentationGate,
} from "@/components/graphics/PresentationGate";

import type {
  PresentationJob,
} from "@/lib/presentation/timeline";

import { SlotMachine } from "./SlotMachine";
import { SlotReel } from "./SlotReel";
import { SlotLever } from "./SlotLever";

import {
  SlotSuspense,
  SlotWinEffects,
} from "./SlotEffects";

import type { SlotMotionPlan } from "./slotMotion";

interface SlotsSceneProps {
  job: PresentationJob | null;

  plan: SlotMotionPlan | null;

  idleStops: SlotStops;

  published: {
    betId: string;
    startsAt: number;
    result: SlotsResult;
  } | null;

  enabled: boolean;
  reducedEffects: boolean;

  onSpin: () => void;
}

function SlotsCamera() {
  const camera = useThree((state) => state.camera);

  const size = useThree((state) => state.size);

  useLayoutEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) {
      return;
    }

    const aspect = size.width / Math.max(1, size.height);

    const fov = 28;

    const vertical = THREE.MathUtils.degToRad(fov);

    const distanceByHeight =
      6.65 / (2 * Math.tan(vertical / 2));

    const distanceByWidth =
      11.25 / (
        2 * Math.tan(vertical / 2) * aspect
      );

    const distance =
      Math.max(distanceByHeight, distanceByWidth) +
      0.7;

    camera.position.set(0.27, 0.22, distance);

    camera.fov = fov;

    camera.near = 0.05;
    camera.far = 120;

    camera.lookAt(0.27, 0.04, 0);

    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  return null;
}

function AmbientHalo() {
  const material = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
    }),
    [],
  );

  useFrame(({ clock }) => {
    if (!material.current) return;

    material.current.uniforms.uTime!.value =
      clock.elapsedTime;
  });

  return (
    <mesh position={[0, 0, -6.5]}>
      <planeGeometry args={[32, 21]} />

      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        vertexShader={`
          varying vec2 vUv;

          void main() {
            vUv = uv;

            gl_Position =
              projectionMatrix *
              modelViewMatrix *
              vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          uniform float uTime;

          varying vec2 vUv;

          void main() {
            vec2 p = vUv - .5;

            p.x *= 1.4;

            float a =
              exp(-5.4 *
                length(p - vec2(-.21, .02))
              );

            float b =
              exp(-5.2 *
                length(p - vec2(.20, .01))
              );

            vec3 c =
              vec3(.025, .42, .68) * a +
              vec3(.40, .09, .83) * b;

            c *= .82 + .08 * sin(uTime * .65);

            gl_FragColor = vec4(c, .7);

            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `}
      />
    </mesh>
  );
}

export function SlotsScene({
  job,
  plan,
  idleStops,
  published,
  enabled,
  reducedEffects,
  onSpin,
}: SlotsSceneProps) {
  return (
    <>
      <SlotsCamera />

      <StudioEnvironment />

      <AmbientHalo />

      <ambientLight
        color="#C8D7FF"
        intensity={0.72}
      />

      <directionalLight
        color="#D7E7FF"
        position={[3, 6, 5]}
        intensity={2.1}
      />

      <pointLight
        color="#56DFFF"
        position={[-4.5, 1.9, 2.2]}
        intensity={13}
        distance={8}
      />

      <pointLight
        color="#A674FF"
        position={[4.4, -0.4, 2.1]}
        intensity={15}
        distance={8}
      />

      <SlotMachine />

      {Array.from({ length: 5 }, (_, reel) => (
        <SlotReel
          key={reel}
          reel={reel}
          idleStop={idleStops[reel]!}
          plan={plan}
          startsAt={job?.startsAt ?? 0}
        />
      ))}

      <SlotLever
        plan={plan}
        startsAt={job?.startsAt ?? 0}
        enabled={enabled}
        onSpin={onSpin}
      />

      {plan && job && (
        <SlotSuspense
          key={job.id}
          plan={plan}
          startsAt={job.startsAt}
        />
      )}

      {!job && published && (
        <SlotWinEffects
          key={published.betId}
          betId={published.betId}
          startsAt={published.startsAt}
          result={published.result}
          reducedEffects={reducedEffects}
        />
      )}

      {job && (
        <PresentationGate
          key={job.id}
          job={job}
        />
      )}
    </>
  );
}
