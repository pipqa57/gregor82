export const TRAIL_VERTEX = `
  varying vec2 vUv;

  void main() {
    vUv = uv;

    gl_Position =
      projectionMatrix *
      modelViewMatrix *
      vec4(position, 1.0);
  }
`;

export const TRAIL_FRAGMENT = `
  uniform float uTime;
  uniform float uHeat;
  uniform float uOpacity;

  varying vec2 vUv;

  void main() {
    float along = vUv.y;

    float across =
      abs(vUv.x * 2.0 - 1.0);

    float core = exp(
      -across * across * 28.0
    );

    float glow = exp(
      -across * across * 3.8
    );

    float fade =
      pow(
        max(0.0, 1.0 - along),
        1.7
      );

    float stream =
      0.92 +
      0.08 *
      sin(
        along * 67.0 -
        uTime * 9.0
      );

    vec3 orange = vec3(
      3.8,
      1.12,
      0.16
    );

    vec3 cyan = vec3(
      0.23,
      2.4,
      4.6
    );

    vec3 violet = vec3(
      1.42,
      0.36,
      3.7
    );

    vec3 base = mix(
      orange,
      cyan,
      uHeat
    );

    base = mix(
      base,
      violet,
      along * 0.72
    );

    vec3 color =
      base * glow +
      vec3(3.2, 3.4, 4.0) *
        core *
        0.72;

    float alpha =
      (
        glow * 0.43 +
        core * 0.66
      ) *
      fade *
      stream *
      uOpacity;

    gl_FragColor = vec4(
      color,
      alpha
    );
  }
`;
