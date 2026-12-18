"use client";

import {
  useMemo,
  useRef,
  type MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import { seededRandom } from "@/lib/graphics/procedural";

import type { FlightFrame } from "./flight";

interface Props {
  flight: MutableRefObject<FlightFrame>;

  impact: MutableRefObject<number>;
}

const shockVertex = `
  varying vec2 vUv;

  void main() {
    vUv = uv;

    gl_Position =
      projectionMatrix *
      modelViewMatrix *
      vec4(position, 1.0);
  }
`;

const shockFragment = `
  uniform float uProgress;

  varying vec2 vUv;

  void main() {
    float radius =
      length(vUv - 0.5) * 2.0;

    float ring =
      1.0 -
      smoothstep(
        0.005,
        0.09,
        abs(radius - 0.75)
      );

    float halo =
      exp(
        -abs(radius - 0.75) *
        13.0
      );

    float fade =
      pow(1.0 - uProgress, 1.6);

    vec3 color = mix(
      vec3(4.5, 2.2, 0.7),
      vec3(2.2, 0.18, 0.12),
      uProgress
    );

    gl_FragColor = vec4(
      color,
      (ring + halo * 0.25) * fade
    );
  }
`;

function createHullFragment(): THREE.BufferGeometry {
  const shape = new THREE.Shape();

  shape.moveTo(-0.16, -0.22);

  shape.lineTo(0.11, -0.17);

  shape.lineTo(0.19, 0.04);

  shape.lineTo(0.08, 0.23);

  shape.lineTo(-0.14, 0.16);

  shape.closePath();

  return new THREE.ExtrudeGeometry(
    shape,

    {
      depth: 0.035,

      bevelEnabled: true,

      bevelSize: 0.015,

      bevelThickness: 0.01,

      bevelSegments: 2,
    },
  );
}

export function RocketExplosion({
  flight,
  impact,
}: Props) {
  const root =
    useRef<THREE.Group>(null);

  const flash =
    useRef<THREE.PointLight>(null);

  const shock =
    useRef<THREE.Mesh>(null);

  const debris =
    useRef<THREE.InstancedMesh>(null);

  const embers =
    useRef<THREE.InstancedMesh>(null);

  const smoke =
    useRef<THREE.InstancedMesh>(null);

  const smokeMaterial =
    useRef<THREE.MeshBasicMaterial>(null);

  const dummy = useMemo(
    () => new THREE.Object3D(),
    [],
  );

  const fragmentGeometry = useMemo(
    createHullFragment,
    [],
  );

  const uniforms = useMemo(
    () => ({
      uProgress: {
        value: 0,
      },
    }),
    [],
  );

  const particles = useMemo(() => {
    const random = seededRandom(917239);

    return Array.from(
      { length: 260 },

      () => {
        const angle =
          random() * Math.PI * 2;

        const z =
          random() * 2 - 1;

        const radial =
          Math.sqrt(1 - z * z);

        return {
          x:
            Math.cos(angle) *
            radial,

          y:
            Math.sin(angle) *
            radial,

          z,

          speed:
            2.6 + random() * 8,

          spin:
            (random() - 0.5) * 15,

          scale:
            0.3 + random() * 1.4,

          lifetime:
            0.6 + random() * 1.7,

          delay:
            random() * 0.15,
        };
      },
    );
  }, []);

  useFrame(({ camera }) => {
    const frame = flight.current;

    const age = frame.explosionAge;

    const active =
      frame.phase === "CRASHED" &&
      age >= 0 &&
      age < 3;

    if (!root.current) {
      return;
    }

    root.current.visible = active;

    if (!active) {
      impact.current = 0;

      return;
    }

    root.current.position.copy(
      frame.position,
    );

    impact.current =
      Math.exp(-age * 13);

    if (flash.current) {
      flash.current.intensity =
        115 * Math.exp(-age * 11);
    }

    if (shock.current) {
      const progress = Math.min(
        1,
        age / 0.85,
      );

      shock.current.visible =
        progress < 1;

      shock.current.quaternion.copy(
        camera.quaternion,
      );

      shock.current.scale.setScalar(
        0.2 +
        13 *
        (1 - Math.exp(-progress * 3)),
      );

      uniforms.uProgress.value = progress;
    }

    if (debris.current) {
      for (let i = 0; i < 28; i++) {
        const particle = particles[i];

        const t = Math.max(
          0,
          age - particle.delay,
        );

        const distance =
          particle.speed *
          (1 - Math.exp(-1.4 * t)) /
          1.4;

        dummy.position.set(
          particle.x * distance,

          particle.y * distance -
            1.7 * t * t,

          particle.z * distance,
        );

        dummy.rotation.set(
          particle.spin * t,

          particle.spin * 0.7 * t,

          particle.spin * 1.3 * t,
        );

        const fade = Math.max(
          0,
          1 - age / 2.8,
        );

        dummy.scale.setScalar(
          particle.scale *
          Math.sqrt(fade),
        );

        dummy.updateMatrix();

        debris.current.setMatrixAt(
          i,
          dummy.matrix,
        );
      }

      debris.current.instanceMatrix.needsUpdate = true;
    }

    if (embers.current) {
      for (let i = 0; i < 180; i++) {
        const particle = particles[i + 28];

        const t = Math.max(
          0,
          age - particle.delay,
        );

        const life = Math.max(
          0,
          1 - t / particle.lifetime,
        );

        const distance =
          particle.speed *
          1.4 *
          (1 - Math.exp(-2.3 * t)) /
          2.3;

        dummy.position.set(
          particle.x * distance,

          particle.y * distance -
            t * t * 1.3,

          particle.z * distance,
        );

        dummy.rotation.set(
          particle.spin * t,
          particle.spin,
          particle.spin * 0.8 * t,
        );

        const size =
          particle.scale * life * 0.026;

        dummy.scale.set(
          size,
          size * 2.6,
          size,
        );

        dummy.updateMatrix();

        embers.current.setMatrixAt(
          i,
          dummy.matrix,
        );
      }

      embers.current.instanceMatrix.needsUpdate = true;
    }

    if (smoke.current) {
      for (let i = 0; i < 48; i++) {
        const particle = particles[208 + i];

        const t = Math.max(
          0,
          age - particle.delay,
        );

        const spread =
          1.6 *
          (1 - Math.exp(-t * 2.1));

        dummy.position.set(
          particle.x *
            spread *
            particle.scale,

          particle.y *
            spread +
            t * 0.65,

          particle.z * spread,
        );

        dummy.rotation.set(
          t * particle.spin * 0.09,
          t * 0.3,
          particle.spin,
        );

        dummy.scale.setScalar(
          (0.18 + t * 0.51) *
          particle.scale,
        );

        dummy.updateMatrix();

        smoke.current.setMatrixAt(
          i,
          dummy.matrix,
        );
      }

      smoke.current.instanceMatrix.needsUpdate = true;
    }

    if (smokeMaterial.current) {
      smokeMaterial.current.opacity =
        0.12 *
        Math.min(1, age * 7) *
        Math.max(0, 1 - age / 3);
    }
  });

  return (
    <group ref={root} visible={false}>
      <pointLight
        ref={flash}
        color="#FFAC5C"
        distance={18}
        decay={2}
      />

      <mesh ref={shock}>
        <planeGeometry args={[1, 1]} />

        <shaderMaterial
          uniforms={uniforms}
          vertexShader={shockVertex}
          fragmentShader={shockFragment}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      <instancedMesh
        ref={debris}
        args={[
          fragmentGeometry,
          undefined,
          28,
        ]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          color="#A3AABC"
          metalness={0.82}
          roughness={0.29}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      <instancedMesh
        ref={embers}
        args={[undefined, undefined, 180]}
        frustumCulled={false}
      >
        <icosahedronGeometry args={[1, 0]} />

        <meshBasicMaterial
          color={[4.6, 1.15, 0.18]}
          toneMapped={false}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>

      <instancedMesh
        ref={smoke}
        args={[undefined, undefined, 48]}
        frustumCulled={false}
      >
        <icosahedronGeometry args={[1, 1]} />

        <meshBasicMaterial
          ref={smokeMaterial}
          color="#554C56"
          transparent
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}
