"use client";

import {
  useMemo,
  useRef,
  type MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import {
  seededRandom,
  smoothstep,
} from "@/lib/graphics/procedural";

import type { FlightFrame } from "./flight";

const vertexShader = `
  varying vec2 vUv;

  uniform float uTime;
  uniform float uPower;

  void main() {
    vUv = uv;

    vec3 p = position;

    float t = 1.0 - uv.y;

    float ripple =
      sin(t * 18.0 - uTime * 25.0) * 0.035 +
      sin(t * 41.0 - uTime * 36.0) * 0.018;

    p.xz *=
      1.0 +
      ripple *
      (0.5 + t);

    p.x +=
      sin(t * 11.0 - uTime * 11.0) *
      0.055 *
      t;

    p.y =
      -t *
      (1.4 + uPower * 2.2) *
      (1.0 + 0.055 * sin(uTime * 37.0));

    gl_Position =
      projectionMatrix *
      modelViewMatrix *
      vec4(p, 1.0);
  }
`;

const fragmentShader = `
  varying vec2 vUv;

  uniform float uTime;
  uniform float uPower;
  uniform float uCore;

  void main() {
    float t = 1.0 - vUv.y;

    float noise =
      0.87 +
      0.09 *
      sin(
        vUv.x * 43.98 +
        t * 22.0 -
        uTime * 29.0
      ) +
      0.04 *
      sin(t * 54.0 - uTime * 51.0);

    vec3 warm = mix(
      vec3(5.0, 3.5, 1.6),
      vec3(2.35, 0.18, 0.025),
      t
    );

    vec3 plasma = mix(
      vec3(3.1, 4.2, 5.0),
      vec3(0.45, 0.12, 3.2),
      t
    );

    vec3 color = mix(
      warm,
      plasma,
      smoothstep(0.05, 0.66, uPower)
    );

    color = mix(
      color,
      vec3(4.0, 4.5, 5.0),
      uCore * (1.0 - t)
    );

    float alpha =
      pow(1.0 - t, 1.15) *
      noise;

    gl_FragColor = vec4(
      color,
      alpha * (0.58 + uCore * 0.35)
    );
  }
`;

interface Props {
  flight: MutableRefObject<FlightFrame>;
}

export function RocketExhaust({
  flight,
}: Props) {
  const group = useRef<THREE.Group>(null);

  const sparks =
    useRef<THREE.InstancedMesh>(null);

  const light = useRef<THREE.PointLight>(null);

  const dummy = useMemo(
    () => new THREE.Object3D(),
    [],
  );

  const uniforms = useMemo(
    () =>
      [0, 1].map((core) => ({
        uTime: { value: 0 },

        uPower: { value: 0 },

        uCore: { value: core },
      })),

    [],
  );

  const particles = useMemo(() => {
    const random = seededRandom(788235);

    return Array.from(
      { length: 100 },
      () => ({
        offset: random(),

        angle:
          random() * Math.PI * 2,

        speed:
          0.7 + random() * 1.6,

        spread:
          0.08 + random() * 0.38,
      }),
    );
  }, []);

  useFrame(({ clock }) => {
    if (!group.current) {
      return;
    }

    const frame = flight.current;

    const visible =
      frame.phase === "FLYING";

    group.current.visible = visible;

    if (!visible) {
      return;
    }

    const time = clock.elapsedTime;

    const power = smoothstep(
      1,
      5,
      frame.multiplier,
    );

    for (const uniform of uniforms) {
      uniform.uTime.value = time;
      uniform.uPower.value = power;
    }

    if (light.current) {
      light.current.intensity =
        5 +
        Math.sin(time * 35) * 0.7;

      light.current.color.setRGB(
        1.0 - power * 0.68,
        0.25 + power * 0.4,
        0.06 + power * 0.94,
      );
    }

    if (!sparks.current) {
      return;
    }

    particles.forEach((particle, index) => {
      const t =
        (
          particle.offset +
          time * particle.speed
        ) % 1;

      const distance =
        particle.spread *
        (0.3 + t);

      dummy.position.set(
        Math.cos(particle.angle) *
          distance,

        -t * (2.8 + power * 2.6),

        Math.sin(particle.angle) *
          distance,
      );

      const size =
        (1 - t) * 0.024;

      dummy.scale.set(
        size,
        size * 4,
        size,
      );

      dummy.updateMatrix();

      sparks.current!.setMatrixAt(
        index,
        dummy.matrix,
      );
    });

    sparks.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group
      ref={group}
      position={[0, -1.88, 0]}
    >
      {[0, 1].map((layer) => (
        <mesh
          key={layer}
          scale={
            layer === 0
              ? [1, 1, 1]
              : [0.58, 0.77, 0.58]
          }
        >
          <cylinderGeometry
            args={[
              0.29,
              0.015,
              1,
              32,
              24,
              true,
            ]}
          />

          <shaderMaterial
            uniforms={uniforms[layer]}
            vertexShader={vertexShader}
            fragmentShader={fragmentShader}
            transparent
            depthWrite={false}
            toneMapped={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}

      <instancedMesh
        ref={sparks}
        args={[
          undefined,
          undefined,
          particles.length,
        ]}
        frustumCulled={false}
      >
        <icosahedronGeometry args={[1, 0]} />

        <meshBasicMaterial
          color={[2.7, 1.7, 0.52]}
          toneMapped={false}
          transparent
          opacity={0.7}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>

      <pointLight
        ref={light}
        distance={5}
        decay={2}
        intensity={5}
      />
    </group>
  );
}
