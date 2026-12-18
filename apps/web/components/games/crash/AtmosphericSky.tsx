"use client";

import {
  useMemo,
  useRef,
  type MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import type { FlightFrame } from "./flight";

const vertexShader = `
  varying vec3 vDirection;

  void main() {
    vDirection = position;

    gl_Position =
      projectionMatrix *
      modelViewMatrix *
      vec4(position, 1.0);
  }
`;

const fragmentShader = `
  precision highp float;

  uniform float uMultiplier;
  uniform float uTime;

  varying vec3 vDirection;

  float hash(vec3 p) {
    p = fract(p * 0.1031);

    p += dot(p, p.yzx + 33.33);

    return fract(
      (p.x + p.y) * p.z
    );
  }

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);

    f = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(
        mix(
          hash(i + vec3(0,0,0)),
          hash(i + vec3(1,0,0)),
          f.x
        ),
        mix(
          hash(i + vec3(0,1,0)),
          hash(i + vec3(1,1,0)),
          f.x
        ),
        f.y
      ),

      mix(
        mix(
          hash(i + vec3(0,0,1)),
          hash(i + vec3(1,0,1)),
          f.x
        ),
        mix(
          hash(i + vec3(0,1,1)),
          hash(i + vec3(1,1,1)),
          f.x
        ),
        f.y
      ),

      f.z
    );
  }

  float fbm(vec3 p) {
    float value = 0.0;

    float amplitude = 0.5;

    for (int i = 0; i < 4; i++) {
      value += amplitude * noise(p);

      p = p * 2.03 + vec3(4.1, 2.7, 8.9);

      amplitude *= 0.5;
    }

    return value;
  }

  void main() {
    vec3 dir = normalize(vDirection);

    float atmosphere = smoothstep(
      1.05,
      1.95,
      uMultiplier
    );

    float space = smoothstep(
      1.85,
      4.1,
      uMultiplier
    );

    float vertical = clamp(
      dir.y * 0.85 + 0.5,
      0.0,
      1.0
    );

    vec3 sunset = mix(
      vec3(0.92, 0.28, 0.15),
      vec3(0.035, 0.055, 0.18),
      pow(vertical, 0.68)
    );

    float horizon =
      exp(-abs(dir.y + 0.18) * 6.5);

    sunset += vec3(
      0.44,
      0.17,
      0.052
    ) * horizon;

    vec3 stratosphere = mix(
      vec3(0.065, 0.12, 0.34),
      vec3(0.008, 0.012, 0.062),
      vertical
    );

    vec3 vacuum = vec3(
      0.0015,
      0.0025,
      0.009
    );

    vec3 color = mix(
      sunset,
      stratosphere,
      atmosphere
    );

    color = mix(
      color,
      vacuum,
      space
    );

    vec3 sunDirection = normalize(
      vec3(-0.82, 0.05, -1.0)
    );

    float sun = max(
      dot(dir, sunDirection),
      0.0
    );

    color +=
      vec3(1.0, 0.49, 0.18) *
      pow(sun, 12.0) *
      0.34 *
      (1.0 - space);

    color +=
      vec3(2.3, 1.1, 0.37) *
      pow(sun, 420.0) *
      (1.0 - atmosphere);

    float planetEdge =
      dir.y +
      0.38 +
      dir.x * dir.x * 0.27;

    float planet =
      1.0 -
      smoothstep(
        -0.015,
        0.015,
        planetEdge
      );

    float planetLight =
      exp(-abs(planetEdge) * 44.0);

    vec3 planetColor = mix(
      vec3(0.008, 0.023, 0.075),
      vec3(0.032, 0.12, 0.23),
      horizon
    );

    color = mix(
      color,
      planetColor,
      planet * atmosphere
    );

    color +=
      vec3(0.11, 0.48, 1.1) *
      planetLight *
      atmosphere *
      (1.0 - space * 0.55);

    float nebula = fbm(
      dir * 5.1 +
      vec3(
        uTime * 0.002,
        0.0,
        1.2
      )
    );

    float band = exp(
      -abs(
        dir.y +
        dir.x * 0.27 -
        0.1
      ) * 3.5
    );

    vec3 nebulaColor = mix(
      vec3(0.025, 0.013, 0.088),
      vec3(0.04, 0.063, 0.17),
      nebula
    );

    color +=
      nebulaColor *
      pow(nebula, 2.3) *
      band *
      2.0 *
      space;

    gl_FragColor = vec4(color, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function AtmosphericSky({
  flight,
}: {
  flight: MutableRefObject<FlightFrame>;
}) {
  const mesh = useRef<THREE.Mesh>(null);

  const uniforms = useMemo(
    () => ({
      uMultiplier: {
        value: 1,
      },

      uTime: {
        value: 0,
      },
    }),
    [],
  );

  useFrame(({ camera, clock }) => {
    if (mesh.current) {
      mesh.current.position.copy(
        camera.position,
      );
    }

    uniforms.uMultiplier.value =
      flight.current.multiplier;

    uniforms.uTime.value =
      clock.elapsedTime;
  });

  return (
    <mesh
      ref={mesh}
      renderOrder={-100}
      frustumCulled={false}
    >
      <sphereGeometry args={[850, 48, 32]} />

      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}
