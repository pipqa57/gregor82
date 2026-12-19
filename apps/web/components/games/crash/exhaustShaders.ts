export const EXHAUST_VERTEX = `
  uniform float uTime;
  uniform float uLength;
  uniform float uRadius;
  uniform float uLayer;

  varying float vAlong;
  varying float vAngle;

  varying vec3 vViewNormal;
  varying vec3 vViewPosition;

  float hash(float n) {
    return fract(sin(n) * 43758.5453123);
  }

  float noise1(float x) {
    float i = floor(x);
    float f = fract(x);

    f = f * f * (3.0 - 2.0 * f);

    return mix(
      hash(i),
      hash(i + 1.0),
      f
    );
  }

  void main() {
    vec3 p = position;

    float along = clamp(
      0.5 - p.y,
      0.0,
      1.0
    );

    float angle = atan(p.z, p.x);

    float turbulence =
      noise1(
        along * 10.0 -
        uTime * 11.0 +
        sin(angle * 3.0)
      );

    float pulse =
      1.0 +
      0.055 * sin(
        along * 22.0 -
        uTime * 27.0 +
        angle * 2.0
      );

    float envelope =
      pow(
        max(0.0, 1.0 - along),
        0.68
      );

    float radius =
      uRadius *
      envelope *
      pulse *
      (
        0.92 +
        turbulence * 0.18
      );

    vec2 radial = normalize(
      p.xz + vec2(0.00001)
    );

    p.xz = radial * radius;

    p.y =
      -along *
      uLength *
      (
        1.0 +
        0.04 * sin(
          uTime * 17.0 +
          uLayer
        )
      );

    p.x +=
      sin(along * 12.0 - uTime * 14.0) *
      0.027 *
      along *
      uLayer;

    p.z +=
      cos(along * 15.0 - uTime * 17.0) *
      0.024 *
      along *
      uLayer;

    vAlong = along;
    vAngle = angle;

    vec4 viewPosition =
      modelViewMatrix * vec4(p, 1.0);

    vViewPosition = -viewPosition.xyz;

    vViewNormal = normalize(
      normalMatrix * normal
    );

    gl_Position =
      projectionMatrix * viewPosition;
  }
`;

export const EXHAUST_FRAGMENT = `
  uniform float uTime;
  uniform float uLayer;
  uniform float uPower;
  uniform float uHeat;

  uniform vec3 uHot;
  uniform vec3 uCold;

  varying float vAlong;
  varying float vAngle;

  varying vec3 vViewNormal;
  varying vec3 vViewPosition;

  void main() {
    float along = vAlong;

    float fresnel = pow(
      1.0 - abs(
        dot(
          normalize(vViewNormal),
          normalize(vViewPosition)
        )
      ),
      1.7
    );

    float stripes =
      0.86 +
      0.14 *
      sin(
        along * 48.0 -
        uTime * 36.0 +
        sin(vAngle * 4.0)
      );

    vec3 plasma = mix(
      uHot,
      uCold,
      uHeat
    );

    vec3 whiteCore = vec3(
      4.8,
      4.6,
      3.9
    );

    vec3 color = mix(
      whiteCore,
      plasma,
      smoothstep(
        0.02,
        0.73,
        along
      )
    );

    float fade =
      pow(
        1.0 - along,
        0.72
      );

    float layerOpacity = mix(
      0.93,
      0.26,
      clamp(
        uLayer / 2.0,
        0.0,
        1.0
      )
    );

    float alpha =
      fade *
      stripes *
      layerOpacity *
      uPower;

    color *=
      1.0 +
      fresnel * 0.36;

    gl_FragColor = vec4(
      color,
      alpha
    );
  }
`;
