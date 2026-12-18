"use client";

import {
  useMemo,
  useRef,
  type MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import {
  sampleFlightPosition,
  type FlightFrame,
} from "./flight";

const SEGMENTS = 110;

const vertexShader = `
  attribute float aAge;

  varying float vAge;
  varying vec2 vUv;

  void main() {
    vAge = aAge;

    vUv = uv;

    gl_Position =
      projectionMatrix *
      modelViewMatrix *
      vec4(position, 1.0);
  }
`;

const fragmentShader = `
  varying float vAge;
  varying vec2 vUv;

  uniform float uAlpha;
  uniform float uPower;

  void main() {
    float edge =
      abs(vUv.x - 0.5) * 2.0;

    float center =
      pow(1.0 - edge, 2.1);

    float fade =
      pow(1.0 - vAge, 1.65);

    vec3 warm =
      vec3(3.4, 0.75, 0.13);

    vec3 cold =
      vec3(0.13, 1.8, 3.5);

    vec3 color =
      mix(warm, cold, uPower);

    color = mix(
      color,
      vec3(0.82, 0.16, 2.1),
      vAge
    );

    color +=
      vec3(0.65, 0.82, 1.0) *
      center;

    gl_FragColor = vec4(
      color,
      center * fade * uAlpha
    );
  }
`;

export function FlightTrail({
  flight,
}: {
  flight: MutableRefObject<FlightFrame>;
}) {
  const mesh =
    useRef<THREE.Mesh>(null);

  const data = useMemo(() => {
    const geometry =
      new THREE.BufferGeometry();

    const positions =
      new Float32Array(
        (SEGMENTS + 1) * 2 * 3,
      );

    const uvs =
      new Float32Array(
        (SEGMENTS + 1) * 2 * 2,
      );

    const ages =
      new Float32Array(
        (SEGMENTS + 1) * 2,
      );

    const indices: number[] = [];

    for (let i = 0; i <= SEGMENTS; i++) {
      const offset = i * 2;

      const age = i / SEGMENTS;

      ages[offset] = age;
      ages[offset + 1] = age;

      uvs[offset * 2] = 0;
      uvs[offset * 2 + 1] = age;

      uvs[offset * 2 + 2] = 1;
      uvs[offset * 2 + 3] = age;

      if (i < SEGMENTS) {
        indices.push(
          offset,
          offset + 1,
          offset + 2,

          offset + 1,
          offset + 3,
          offset + 2,
        );
      }
    }

    const attribute =
      new THREE.BufferAttribute(
        positions,
        3,
      );

    attribute.setUsage(
      THREE.DynamicDrawUsage,
    );

    geometry.setAttribute(
      "position",
      attribute,
    );

    geometry.setAttribute(
      "uv",
      new THREE.BufferAttribute(uvs, 2),
    );

    geometry.setAttribute(
      "aAge",
      new THREE.BufferAttribute(ages, 1),
    );

    geometry.setIndex(indices);

    return {
      geometry,

      attribute,

      point: new THREE.Vector3(),

      previous: new THREE.Vector3(),

      direction: new THREE.Vector3(),

      normal: new THREE.Vector3(),

      view: new THREE.Vector3(),

      uniforms: {
        uAlpha: { value: 1 },

        uPower: { value: 0 },
      },
    };
  }, []);

  useFrame(({ camera }) => {
    if (!mesh.current) {
      return;
    }

    const frame = flight.current;

    const visible =
      frame.elapsed > 0.05 &&
      (
        frame.phase === "FLYING" ||
        (
          frame.phase === "CRASHED" &&
          frame.explosionAge < 1.3
        )
      );

    mesh.current.visible = visible;

    if (!visible) {
      return;
    }

    data.uniforms.uAlpha.value =
      frame.phase === "CRASHED"
        ? Math.max(
            0,
            1 -
            frame.explosionAge / 1.3,
          )
        : 0.88;

    data.uniforms.uPower.value =
      Math.min(
        1,
        frame.intensity * 2.5,
      );

    const duration = Math.min(
      frame.elapsed,
      5.5,
    );

    for (let i = 0; i <= SEGMENTS; i++) {
      const age = i / SEGMENTS;

      const time =
        frame.elapsed -
        duration * age;

      sampleFlightPosition(
        time,
        data.point,
      );

      sampleFlightPosition(
        Math.max(0, time - 0.025),
        data.previous,
      );

      data.direction
        .subVectors(
          data.point,
          data.previous,
        )
        .normalize();

      if (data.direction.lengthSq() < 0.001) {
        data.direction.set(0, 1, 0);
      }

      data.point.addScaledVector(
        data.direction,
        -1.78,
      );

      data.view.subVectors(
        camera.position,
        data.point,
      );

      data.normal
        .crossVectors(
          data.direction,
          data.view,
        )
        .normalize();

      const width =
        0.3 +
        age * 0.58;

      const index = i * 2;

      data.attribute.setXYZ(
        index,

        data.point.x -
          data.normal.x * width,

        data.point.y -
          data.normal.y * width,

        data.point.z -
          data.normal.z * width,
      );

      data.attribute.setXYZ(
        index + 1,

        data.point.x +
          data.normal.x * width,

        data.point.y +
          data.normal.y * width,

        data.point.z +
          data.normal.z * width,
      );
    }

    data.attribute.needsUpdate = true;
  });

  return (
    <mesh
      ref={mesh}
      geometry={data.geometry}
      frustumCulled={false}
    >
      <shaderMaterial
        uniforms={data.uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        toneMapped={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}
