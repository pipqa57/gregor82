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

interface Props {
  flight: MutableRefObject<FlightFrame>;
}

function StarLayer({
  flight,
  count,
  radius,
  parallax,
  seed,
}: Props & {
  count: number;
  radius: number;
  parallax: number;
  seed: number;
}) {
  const mesh =
    useRef<THREE.InstancedMesh>(null);

  const material =
    useRef<THREE.MeshBasicMaterial>(null);

  const data = useMemo(() => {
    const random = seededRandom(seed);

    const dummy = new THREE.Object3D();

    const matrices: THREE.Matrix4[] = [];

    const colors: THREE.Color[] = [];

    for (let index = 0; index < count; index++) {
      const phi =
        random() * Math.PI * 2;

      const theta =
        Math.acos(2 * random() - 1);

      const distance =
        radius * (0.65 + random() * 0.35);

      dummy.position.set(
        Math.sin(theta) *
          Math.cos(phi) *
          distance,

        Math.cos(theta) * distance,

        Math.sin(theta) *
          Math.sin(phi) *
          distance,
      );

      const size =
        radius *
        (
          0.00032 +
          Math.pow(random(), 4) *
          0.0009
        );

      dummy.scale.setScalar(size);

      dummy.updateMatrix();

      matrices.push(
        dummy.matrix.clone(),
      );

      colors.push(
        new THREE.Color()
          .setHSL(
            0.52 + random() * 0.16,
            0.25 + random() * 0.25,
            0.68 + random() * 0.3,
          )
          .multiplyScalar(
            1 + random() * 1.7,
          ),
      );
    }

    return { matrices, colors };
  }, [count, radius, seed]);

  useFrame(({ camera }) => {
    if (!mesh.current || !material.current) {
      return;
    }

    const frame = flight.current;

    const visibility = smoothstep(
      1.65,
      3.75,
      frame.multiplier,
    );

    mesh.current.visible =
      visibility > 0.001;

    mesh.current.position.copy(
      camera.position,
    );

    mesh.current.rotation.z =
      -frame.position.x *
      parallax /
      radius;

    mesh.current.rotation.x =
      frame.position.y *
      parallax /
      radius;

    material.current.opacity = visibility;
  });

  return (
    <instancedMesh
      ref={(target) => {
        mesh.current = target;

        if (!target) {
          return;
        }

        data.matrices.forEach(
          (matrix, index) => {
            target.setMatrixAt(
              index,
              matrix,
            );

            target.setColorAt(
              index,
              data.colors[index],
            );
          },
        );

        target.instanceMatrix.needsUpdate = true;

        if (target.instanceColor) {
          target.instanceColor.needsUpdate = true;
        }
      }}
      args={[undefined, undefined, count]}
      frustumCulled={false}
    >
      <icosahedronGeometry args={[1, 0]} />

      <meshBasicMaterial
        ref={material}
        transparent
        depthWrite={false}
        toneMapped={false}
        blending={THREE.AdditiveBlending}
      />
    </instancedMesh>
  );
}

function AtmosphericClouds({
  flight,
}: Props) {
  const mesh =
    useRef<THREE.InstancedMesh>(null);

  const material =
    useRef<THREE.MeshStandardMaterial>(null);

  const matrices = useMemo(() => {
    const random = seededRandom(832);

    const dummy = new THREE.Object3D();

    const result: THREE.Matrix4[] = [];

    for (let cluster = 0; cluster < 18; cluster++) {
      const x =
        random() * 56 - 13;

      const y =
        random() * 27 + 3;

      const z =
        -8 - random() * 18;

      for (let index = 0; index < 10; index++) {
        const size =
          0.75 + random() * 1.65;

        dummy.position.set(
          x + random() * 6,
          y + random() * 1.4,
          z + random() * 3,
        );

        dummy.scale.set(
          size * 1.65,
          size * 0.55,
          size,
        );

        dummy.updateMatrix();

        result.push(
          dummy.matrix.clone(),
        );
      }
    }

    return result;
  }, []);

  useFrame(({ clock }) => {
    if (!mesh.current || !material.current) {
      return;
    }

    const visibility =
      1 -
      smoothstep(
        1.45,
        2.45,
        flight.current.multiplier,
      );

    mesh.current.visible =
      visibility > 0.01;

    mesh.current.position.x =
      Math.sin(clock.elapsedTime * 0.08) *
      0.8;

    material.current.opacity =
      0.24 * visibility;
  });

  return (
    <instancedMesh
      ref={(target) => {
        mesh.current = target;

        if (target) {
          matrices.forEach(
            (matrix, index) => {
              target.setMatrixAt(
                index,
                matrix,
              );
            },
          );

          target.instanceMatrix.needsUpdate = true;
        }
      }}
      args={[undefined, undefined, matrices.length]}
    >
      <icosahedronGeometry args={[1, 2]} />

      <meshStandardMaterial
        ref={material}
        color="#D3AFAE"
        roughness={1}
        transparent
        depthWrite={false}
      />
    </instancedMesh>
  );
}

function Meteors({
  flight,
}: Props) {
  const mesh =
    useRef<THREE.InstancedMesh>(null);

  const tails =
    useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(
    () => new THREE.Object3D(),
    [],
  );

  const geometry = useMemo(() => {
    const rock = new THREE.IcosahedronGeometry(
      1,
      2,
    );

    const positions =
      rock.getAttribute("position");

    const point = new THREE.Vector3();

    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(
        positions,
        i,
      );

      const deformation =
        1 +
        Math.sin(point.x * 8.2) * 0.13 +
        Math.cos(point.y * 6.7) * 0.12 +
        Math.sin(point.z * 11.3) * 0.06;

      point.multiplyScalar(deformation);

      point.y *= 0.81;
      point.z *= 1.22;

      positions.setXYZ(
        i,
        point.x,
        point.y,
        point.z,
      );
    }

    rock.computeVertexNormals();

    return rock;
  }, []);

  const objects = useMemo(() => {
    const random = seededRandom(937235);

    return Array.from(
      { length: 14 },
      () => ({
        x: random() * 44 - 12,

        y: random() * 40,

        z: -6 - random() * 27,

        speed: 2.1 + random() * 5,

        size: 0.17 + random() * 0.76,

        rotation: random() * 4,

        phase: random() * 53,
      }),
    );
  }, []);

  useFrame(() => {
    if (!mesh.current || !tails.current) {
      return;
    }

    const frame = flight.current;

    const visibility = smoothstep(
      2.3,
      4,
      frame.multiplier,
    );

    mesh.current.visible =
      visibility > 0.01;

    tails.current.visible =
      mesh.current.visible;

    if (!mesh.current.visible) {
      return;
    }

    objects.forEach((rock, index) => {
      const progress =
        (
          frame.elapsed * rock.speed +
          rock.phase
        ) % 55;

      const x =
        frame.position.x +
        rock.x -
        progress * 0.52;

      const y =
        frame.position.y +
        22 +
        rock.y * 0.35 -
        progress;

      const z =
        frame.position.z +
        rock.z;

      const size =
        rock.size * visibility;

      dummy.position.set(x, y, z);

      dummy.rotation.set(
        frame.elapsed * rock.rotation,
        frame.elapsed * 0.81,
        frame.elapsed * 0.42,
      );

      dummy.scale.setScalar(size);

      dummy.updateMatrix();

      mesh.current!.setMatrixAt(
        index,
        dummy.matrix,
      );

      for (let part = 0; part < 5; part++) {
        const distance =
          (part + 1) * size * 0.65;

        dummy.position.set(
          x + distance * 0.52,
          y + distance,
          z,
        );

        dummy.scale.setScalar(
          size *
          (0.44 - part * 0.075),
        );

        dummy.updateMatrix();

        tails.current!.setMatrixAt(
          index * 5 + part,
          dummy.matrix,
        );
      }
    });

    mesh.current.instanceMatrix.needsUpdate = true;
    tails.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh
        ref={mesh}
        args={[geometry, undefined, objects.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          color="#625D73"
          roughness={0.9}
          metalness={0.11}
        />
      </instancedMesh>

      <instancedMesh
        ref={tails}
        args={[
          undefined,
          undefined,
          objects.length * 5,
        ]}
        frustumCulled={false}
      >
        <icosahedronGeometry args={[1, 0]} />

        <meshBasicMaterial
          color="#9A95AD"
          transparent
          opacity={0.14}
          depthWrite={false}
        />
      </instancedMesh>
    </>
  );
}

function Satellite({
  flight,
}: Props) {
  const satellite =
    useRef<THREE.Group>(null);

  useFrame(() => {
    if (!satellite.current) {
      return;
    }

    const frame = flight.current;

    const t = frame.elapsed;

    const visibility = smoothstep(
      3.4,
      5.1,
      frame.multiplier,
    );

    satellite.current.visible =
      visibility > 0.01;

    satellite.current.scale.setScalar(
      visibility * 0.72,
    );

    satellite.current.position.set(
      frame.position.x +
        Math.cos(t * 0.13) * 7,

      frame.position.y +
        3.2 +
        Math.sin(t * 0.15) * 4,

      frame.position.z - 14,
    );

    satellite.current.rotation.set(
      0.3,
      t * 0.23,
      -0.45,
    );
  });

  return (
    <group ref={satellite}>
      <mesh>
        <cylinderGeometry
          args={[0.34, 0.34, 0.94, 16]}
        />

        <meshStandardMaterial
          color="#B7AC91"
          metalness={0.86}
          roughness={0.29}
        />
      </mesh>

      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 1.25, 0, 0]}
        >
          <mesh>
            <boxGeometry
              args={[1.7, 0.75, 0.04]}
            />

            <meshPhysicalMaterial
              color="#143364"
              metalness={0.55}
              roughness={0.23}
              clearcoat={0.76}
            />
          </mesh>

          {[-0.61, -0.2, 0.2, 0.61].map(
            (x) => (
              <mesh
                key={x}
                position={[x, 0, 0.024]}
              >
                <boxGeometry
                  args={[0.013, 0.75, 0.01]}
                />

                <meshStandardMaterial
                  color="#ABB9E5"
                  metalness={0.92}
                />
              </mesh>
            ),
          )}
        </group>
      ))}

      <mesh position={[0, 0.62, 0]}>
        <sphereGeometry
          args={[0.29, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]}
        />

        <meshStandardMaterial
          color="#CAD2EA"
          roughness={0.28}
          metalness={0.76}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

export function OrbitalWorld({
  flight,
}: Props) {
  return (
    <>
      <StarLayer
        flight={flight}
        count={1900}
        radius={370}
        parallax={0.08}
        seed={37}
      />

      <StarLayer
        flight={flight}
        count={1100}
        radius={170}
        parallax={0.19}
        seed={831}
      />

      <StarLayer
        flight={flight}
        count={450}
        radius={75}
        parallax={0.36}
        seed={7854}
      />

      <AtmosphericClouds flight={flight} />

      <Meteors flight={flight} />

      <Satellite flight={flight} />
    </>
  );
}
