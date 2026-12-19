"use client";

import {
  useMemo,
  useRef,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import { seededRandom } from "@/lib/graphics/procedural";

import { usePreferences } from "@/stores/preferences";

import type {
  FlightRenderFrame,
} from "./flightFrame";

import {
  EXHAUST_FRAGMENT,

  EXHAUST_VERTEX,
} from "./exhaustShaders";

interface ExhaustProps {
  frame: FlightRenderFrame;
}

interface FlameProps extends ExhaustProps {
  layer: number;

  radius: number;

  length: number;
}

function FlameLayer({
  frame,
  layer,
  radius,
  length,
}: FlameProps) {
  const mesh = useRef<THREE.Mesh>(null!);

  const uniforms = useMemo(
    () => ({
      uTime: {
        value: 0,
      },

      uLength: {
        value: length,
      },

      uRadius: {
        value: radius,
      },

      uLayer: {
        value: layer,
      },

      uPower: {
        value: 1,
      },

      uHeat: {
        value: 0,
      },

      uHot: {
        value: new THREE.Color(
          4.5,
          1.28,
          0.12,
        ),
      },

      uCold: {
        value: new THREE.Color(
          0.42,
          1.65,
          5.4,
        ),
      },
    }),

    [layer, length, radius],
  );

  useFrame(({ clock }) => {
    mesh.current.visible = frame.isFlying;

    if (!frame.isFlying) return;

    const time = clock.elapsedTime;

    const multiplier =
      frame.multiplierX100 / 100;

    const heat = THREE.MathUtils.smoothstep(
      multiplier,

      1.4,

      4.5,
    );

    const ignition = THREE.MathUtils.smoothstep(
      frame.elapsedSeconds,

      0,

      0.25,
    );

    uniforms.uTime.value = time;

    uniforms.uHeat.value = heat;

    uniforms.uPower.value =
      0.72 + ignition * 0.28;

    uniforms.uLength.value =
      length *
      (
        0.4 +
        ignition * 0.6
      ) *
      (
        1 +
        heat * 0.65
      );

    uniforms.uRadius.value =
      radius *
      (
        0.87 +
        ignition * 0.13
      );
  }, -3);

  return (
    <mesh
      ref={mesh}

      visible={false}

      frustumCulled={false}
    >
      <cylinderGeometry
        args={[
          1,
          1,
          1,
          28,
          32,
          true,
        ]}
      />

      <shaderMaterial
        uniforms={uniforms}

        vertexShader={EXHAUST_VERTEX}

        fragmentShader={EXHAUST_FRAGMENT}

        transparent

        depthWrite={false}

        side={THREE.DoubleSide}

        blending={THREE.AdditiveBlending}

        toneMapped={false}
      />
    </mesh>
  );
}

function ExhaustSparks({
  frame,
}: ExhaustProps) {
  const reduced = usePreferences(
    (state) => state.reducedEffects,
  );

  const count = reduced ? 30 : 102;

  const mesh = useRef<THREE.InstancedMesh>(null!);

  const dummy = useMemo(
    () => new THREE.Object3D(),

    [],
  );

  const color = useMemo(
    () => new THREE.Color(),

    [],
  );

  const data = useMemo(() => {
    const random = seededRandom(28491);

    return Array.from(
      { length: count },

      () => ({
        angle: random() * Math.PI * 2,

        progress: random(),

        velocity: 0.7 + random() * 0.8,

        spread: 0.08 + random() * 0.31,

        size: 0.009 + random() * 0.019,

        length: 0.05 + random() * 0.15,
      }),
    );
  }, [count]);

  useFrame(({ clock }) => {
    const instance = mesh.current;

    instance.visible = frame.isFlying;

    if (!frame.isFlying) return;

    const time = clock.elapsedTime;

    const heat = THREE.MathUtils.smoothstep(
      frame.multiplierX100 / 100,

      1.6,

      4.2,
    );

    for (let i = 0; i < count; i++) {
      const particle = data[i];

      const u = (
        particle.progress +
        time * particle.velocity
      ) % 1;

      const spread =
        0.045 +
        particle.spread * u;

      const fade = 1 - u;

      dummy.position.set(
        Math.cos(particle.angle) * spread,

        -0.05 -
          u * (2.2 + heat * 1.65),

        Math.sin(particle.angle) * spread,
      );

      dummy.scale.set(
        particle.size * fade,

        particle.length * fade,

        particle.size * fade,
      );

      dummy.rotation.set(
        0,

        0,

        Math.cos(particle.angle) * 0.12,
      );

      dummy.updateMatrix();

      instance.setMatrixAt(
        i,

        dummy.matrix,
      );

      color.setRGB(
        3.8 - heat * 2.7,

        1.22 + heat * 0.91,

        0.21 + heat * 4.3,
      );

      color.multiplyScalar(fade);

      instance.setColorAt(i, color);
    }

    instance.instanceMatrix.needsUpdate = true;

    if (instance.instanceColor) {
      instance.instanceColor.needsUpdate = true;
    }
  }, -3);

  return (
    <instancedMesh
      key={count}

      ref={mesh}

      args={[
        undefined,
        undefined,
        count,
      ]}

      visible={false}

      frustumCulled={false}
    >
      <octahedronGeometry args={[1, 0]} />

      <meshBasicMaterial
        transparent

        depthWrite={false}

        toneMapped={false}

        blending={THREE.AdditiveBlending}
      />
    </instancedMesh>
  );
}

export function NozzleExhaust({
  frame,
}: ExhaustProps) {
  const light = useRef<THREE.PointLight>(null!);

  const ring = useRef<THREE.MeshStandardMaterial>(
    null!,
  );

  const orange = useMemo(
    () => new THREE.Color("#ff8d31"),

    [],
  );

  const blue = useMemo(
    () => new THREE.Color("#4ecaff"),

    [],
  );

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;

    const heat = THREE.MathUtils.smoothstep(
      frame.multiplierX100 / 100,

      1.6,

      4.5,
    );

    light.current.color.lerpColors(
      orange,

      blue,

      heat,
    );

    light.current.intensity = frame.isFlying
      ? 8.5 +
        Math.sin(time * 26) * 0.65
      : 0;

    ring.current.emissive.lerpColors(
      orange,

      blue,

      heat,
    );

    ring.current.emissiveIntensity =
      frame.isFlying
        ? 3.4
        : 0.22;
  }, -3);

  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry
          args={[
            0.217,
            0.019,
            10,
            36,
          ]}
        />

        <meshStandardMaterial
          ref={ring}

          color="#ffe1bc"

          emissive="#ff943e"

          roughness={0.25}

          metalness={0.6}
        />
      </mesh>

      <FlameLayer
        frame={frame}

        layer={0}

        radius={0.115}

        length={1.18}
      />

      <FlameLayer
        frame={frame}

        layer={1}

        radius={0.197}

        length={1.84}
      />

      <FlameLayer
        frame={frame}

        layer={2}

        radius={0.25}

        length={2.35}
      />

      <ExhaustSparks frame={frame} />

      <pointLight
        ref={light}

        position={[0, -0.35, 0]}

        intensity={0}

        distance={5}

        decay={2}
      />
    </group>
  );
}
