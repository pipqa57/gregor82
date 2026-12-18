"use client";

import {
  useEffect,
  useMemo,
  useRef,
  type MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import {
  EUROPEAN_WHEEL,
  RED_NUMBERS,
} from "@orbit/shared";

import {
  WHEEL,
  POCKET_ANGLE,
  TAU,
  lathe,
  sectorGeometry,
} from "./geometry";

import {
  createWalnutTextures,
  createNumberAtlas,
} from "./textures";

import type {
  RouletteFrame,
} from "./physics";

function GoldMaterial() {
  return (
    <meshPhysicalMaterial
      color="#D7A652"
      metalness={0.97}
      roughness={0.19}
      clearcoat={0.45}
      clearcoatRoughness={0.18}
      envMapIntensity={1.45}
    />
  );
}

function GoldRing({
  radius,
  height,
  tube = 0.028,
}: {
  radius: number;

  height: number;

  tube?: number;
}) {
  return (
    <mesh
      position={[0, height, 0]}
      rotation={[Math.PI / 2, 0, 0]}
    >
      <torusGeometry
        args={[radius, tube, 10, 128]}
      />

      <GoldMaterial />
    </mesh>
  );
}

function WalnutBowl() {
  const textures = useMemo(
    createWalnutTextures,
    [],
  );

  const geometry = useMemo(
    () =>
      lathe([
        [0, -0.5],
        [3.4, -0.5],

        [4.1, -0.42],
        [4.35, -0.28],

        [4.47, -0.1],
        [4.51, 0.18],

        [4.5, 0.47],
        [4.46, 0.71],

        [4.37, 0.83],
        [4.22, 0.88],

        [4.1, 0.87],
        [4.01, 0.79],

        [3.99, 0.71],
        [3.95, 0.65],

        [3.87, 0.625],
        [3.77, 0.61],

        [3.62, 0.57],
        [3.4, 0.51],

        [3.16, 0.43],
        [3.06, 0.39],
      ]),

    [],
  );

  useEffect(() => {
    return () => {
      textures.map.dispose();

      textures.bumpMap.dispose();

      textures.roughnessMap.dispose();
    };
  }, [textures]);

  return (
    <>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial
          {...textures}
          metalness={0.045}
          roughness={0.46}
          bumpScale={0.023}
          clearcoat={1}
          clearcoatRoughness={0.12}
          envMapIntensity={1.22}
          side={THREE.DoubleSide}
        />
      </mesh>

      <GoldRing
        radius={4.41}
        height={0.784}
        tube={0.033}
      />

      <GoldRing
        radius={4.05}
        height={0.83}
        tube={0.019}
      />

      <GoldRing
        radius={3.98}
        height={0.708}
        tube={0.024}
      />

      <GoldRing
        radius={3.19}
        height={0.445}
        tube={0.02}
      />

      <GoldRing
        radius={4.49}
        height={0.13}
        tube={0.026}
      />
    </>
  );
}

function Deflectors({
  frame,
}: {
  frame: MutableRefObject<RouletteFrame>;
}) {
  const root =
    useRef<THREE.Group>(null);

  const diamond = useMemo(() => {
    const shape = new THREE.Shape();

    shape.moveTo(0, 0.16);

    shape.lineTo(0.083, 0);

    shape.lineTo(0, -0.16);

    shape.lineTo(-0.083, 0);

    shape.closePath();

    return new THREE.ExtrudeGeometry(
      shape,

      {
        depth: 0.065,

        bevelEnabled: true,

        bevelSegments: 3,

        bevelSize: 0.014,

        bevelThickness: 0.014,
      },
    );
  }, []);

  useFrame(() => {
    if (root.current) {
      root.current.rotation.y =
        frame.current.deflectorOffset;
    }
  });

  return (
    <group ref={root}>
      {Array.from(
        { length: 8 },
        (_, index) => (
          <group
            key={index}
            rotation={[
              0,
              index / 8 * TAU,
              0,
            ]}
          >
            <mesh
              geometry={diamond}
              position={[
                0,
                0.525,
                WHEEL.diamondRadius,
              ]}
              rotation={[
                -Math.PI / 2,
                0,
                index % 2 === 0
                  ? Math.PI / 2
                  : 0,
              ]}
            >
              <GoldMaterial />
            </mesh>
          </group>
        ),
      )}
    </group>
  );
}

function NumberRing() {
  const atlas = useMemo(
    createNumberAtlas,
    [],
  );

  const geometry = useMemo(() => {
    const vertices: number[] = [];

    const uvs: number[] = [];

    const indices: number[] = [];

    const subdivisions = 8;

    EUROPEAN_WHEEL.forEach(
      (_, sector) => {
        const start =
          sector * POCKET_ANGLE -
          POCKET_ANGLE / 2;

        for (
          let i = 0;
          i <= subdivisions;
          i++
        ) {
          const progress =
            i / subdivisions;

          const angle =
            start +
            progress * POCKET_ANGLE;

          const x = Math.sin(angle);

          const z = Math.cos(angle);

          const offset =
            vertices.length / 3;

          vertices.push(
            x * WHEEL.numberInnerRadius,
            0.405,
            z * WHEEL.numberInnerRadius,

            x * WHEEL.numberOuterRadius,
            0.422,
            z * WHEEL.numberOuterRadius,
          );

          const u =
            (
              sector +
              0.01 +
              progress * 0.98
            ) /
            EUROPEAN_WHEEL.length;

          uvs.push(
            u,
            0.99,
            u,
            0.01,
          );

          if (i < subdivisions) {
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
      },
    );

    const result =
      new THREE.BufferGeometry();

    result.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        vertices,
        3,
      ),
    );

    result.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute(
        uvs,
        2,
      ),
    );

    result.setIndex(indices);

    result.computeVertexNormals();

    return result;
  }, []);

  useEffect(() => {
    return () => atlas.dispose();
  }, [atlas]);

  return (
    <mesh geometry={geometry}>
      <meshPhysicalMaterial
        map={atlas}
        color="#FFFFFF"
        metalness={0.17}
        roughness={0.34}
        clearcoat={0.46}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

function Pockets() {
  const geometry = useMemo(
    () =>
      sectorGeometry(
        WHEEL.pocketInnerRadius,

        WHEEL.pocketOuterRadius,

        POCKET_ANGLE * 0.974,

        WHEEL.pocketHeight,
      ),

    [],
  );

  return (
    <>
      {EUROPEAN_WHEEL.map(
        (number, index) => {
          const color =
            number === 0
              ? "#086847"
              : RED_NUMBERS.has(number)
                ? "#79192C"
                : "#10131D";

          return (
            <group
              key={number}
              rotation={[
                0,
                index * POCKET_ANGLE,
                0,
              ]}
            >
              <mesh geometry={geometry}>
                <meshPhysicalMaterial
                  color={color}
                  roughness={0.37}
                  metalness={0.16}
                  clearcoat={0.38}
                  side={THREE.DoubleSide}
                />
              </mesh>

              <group
                rotation={[
                  0,
                  POCKET_ANGLE / 2,
                  0,
                ]}
              >
                <mesh
                  position={[
                    0,
                    0.395,
                    WHEEL.pocketRadius,
                  ]}
                >
                  <boxGeometry
                    args={[0.032, 0.11, 0.615]}
                  />

                  <GoldMaterial />
                </mesh>

                <mesh
                  position={[
                    0,
                    0.451,
                    WHEEL.pocketRadius,
                  ]}
                  rotation={[
                    Math.PI / 2,
                    0,
                    0,
                  ]}
                >
                  <cylinderGeometry
                    args={[
                      0.016,
                      0.016,
                      0.615,
                      8,
                    ]}
                  />

                  <GoldMaterial />
                </mesh>
              </group>
            </group>
          );
        },
      )}

      <GoldRing
        radius={2.03}
        height={0.44}
        tube={0.05}
      />

      <GoldRing
        radius={2.66}
        height={0.404}
        tube={0.022}
      />

      <GoldRing
        radius={3.14}
        height={0.43}
        tube={0.025}
      />
    </>
  );
}

function Turret() {
  const geometry = useMemo(
    () =>
      lathe([
        [0, 1.42],
        [0.12, 1.42],
        [0.18, 1.36],

        [0.22, 1.22],
        [0.24, 1.1],

        [0.31, 1.02],
        [0.46, 0.98],

        [0.63, 0.86],
        [1.1, 0.66],

        [1.56, 0.51],
        [1.92, 0.45],

        [2.03, 0.43],
      ]),

    [],
  );

  return (
    <>
      <mesh geometry={geometry}>
        <GoldMaterial />
      </mesh>

      {[0.4, 0.63, 1.78].map(
        (radius, index) => (
          <GoldRing
            key={radius}
            radius={radius}
            height={[1.02, 0.87, 0.49][index]}
            tube={0.025}
          />
        ),
      )}

      <mesh position={[0, 1.5, 0]}>
        <cylinderGeometry
          args={[0.095, 0.14, 0.42, 32]}
        />

        <GoldMaterial />
      </mesh>

      {[0, 1, 2, 3].map((index) => (
        <group
          key={index}
          rotation={[
            0,
            index * Math.PI / 2,
            0,
          ]}
        >
          <mesh
            position={[0, 1.66, 0.34]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry
              args={[0.037, 0.06, 0.66, 16]}
            />

            <GoldMaterial />
          </mesh>

          <mesh position={[0, 1.66, 0.7]}>
            <sphereGeometry
              args={[0.11, 24, 16]}
            />

            <GoldMaterial />
          </mesh>
        </group>
      ))}

      <mesh position={[0, 1.79, 0]}>
        <sphereGeometry
          args={[0.145, 32, 20]}
        />

        <GoldMaterial />
      </mesh>
    </>
  );
}

export function RouletteWheel({
  frame,
}: {
  frame: MutableRefObject<RouletteFrame>;
}) {
  const rotor = useRef<THREE.Group>(null);

  useFrame(() => {
    if (rotor.current) {
      rotor.current.rotation.y =
        frame.current.rotorAngle;
    }
  });

  return (
    <>
      <WalnutBowl />

      <Deflectors frame={frame} />

      <group ref={rotor}>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry
            args={[3.13, 3.16, 0.41, 128]}
          />

          <meshStandardMaterial
            color="#2C1920"
            metalness={0.25}
            roughness={0.41}
          />
        </mesh>

        <NumberRing />

        <Pockets />

        <Turret />
      </group>
    </>
  );
}
