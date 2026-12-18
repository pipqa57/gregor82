"use client";

import {
  useMemo,
  useRef,
  type MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import type { FlightFrame } from "./flight";

import {
  seededRandom,
  smoothstep,
} from "@/lib/graphics/procedural";

interface Props {
  flight: MutableRefObject<FlightFrame>;
}

function SupportTower({
  side,
  flight,
}: Props & {
  side: -1 | 1;
}) {
  const tower = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!tower.current) {
      return;
    }

    const frame = flight.current;

    const progress =
      frame.phase !== "WAITING"
        ? 1
        : 1 - smoothstep(
            0,
            1.15,
            frame.waitingSeconds,
          );

    tower.current.rotation.z =
      -side * progress * 0.84;
  });

  return (
    <group
      ref={tower}
      position={[side * 1.15, 0.15, 0]}
    >
      {[-0.15, 0.15].map((z) => (
        <mesh
          key={z}
          position={[0, 1.65, z]}
        >
          <cylinderGeometry
            args={[0.042, 0.065, 3.3, 10]}
          />

          <meshStandardMaterial
            color="#434D66"
            metalness={0.85}
            roughness={0.3}
          />
        </mesh>
      ))}

      {Array.from(
        { length: 7 },
        (_, index) => (
          <group
            key={index}
            position={[0, index * 0.45 + 0.2, 0]}
          >
            <mesh
              rotation={[Math.PI / 2, 0, 0]}
            >
              <cylinderGeometry
                args={[0.024, 0.024, 0.34, 8]}
              />

              <meshStandardMaterial
                color="#70809B"
                metalness={0.78}
              />
            </mesh>

            <mesh
              rotation={[0.59, 0, 0]}
              position={[0, 0.22, 0]}
            >
              <cylinderGeometry
                args={[0.021, 0.021, 0.54, 8]}
              />

              <meshStandardMaterial
                color="#38435B"
                metalness={0.8}
              />
            </mesh>
          </group>
        ),
      )}

      {[1.45, 2.81].map((y) => (
        <mesh
          key={y}
          position={[-side * 0.32, y, 0]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry
            args={[0.055, 0.075, 0.67, 12]}
          />

          <meshStandardMaterial
            color="#6987A3"
            metalness={0.82}
            roughness={0.28}
          />
        </mesh>
      ))}

      <mesh position={[0, 3.36, 0]}>
        <sphereGeometry args={[0.06, 12, 8]} />

        <meshBasicMaterial
          color={[3, 0.06, 0.1]}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function PlatformSteam({
  flight,
}: Props) {
  const mesh = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(
    () => new THREE.Object3D(),
    [],
  );

  const particles = useMemo(() => {
    const random = seededRandom(90822);

    return Array.from(
      { length: 92 },
      () => ({
        phase: random(),

        side: random() > 0.5 ? 1 : -1,

        speed: 0.45 + random() * 0.42,

        drift: random() * 1.4,

        depth: random() - 0.5,
      }),
    );
  }, []);

  useFrame(({ clock }) => {
    const target = mesh.current;

    if (!target) {
      return;
    }

    const frame = flight.current;

    const intensity =
      1 -
      smoothstep(0.1, 2.6, frame.elapsed);

    target.visible = intensity > 0.01;

    if (!target.visible) {
      return;
    }

    const time = clock.elapsedTime;

    particles.forEach((particle, index) => {
      const p =
        (
          particle.phase +
          time * particle.speed
        ) % 1;

      const radius =
        (0.045 + p * 0.27) *
        Math.sin(p * Math.PI) *
        intensity;

      dummy.position.set(
        particle.side *
          (
            0.28 +
            p * particle.drift +
            Math.sin(
              time * 2 + index,
            ) * p * 0.14
          ),

        0.32 +
          p * 0.81 +
          Math.sin(
            p * 5 + index,
          ) * 0.1,

        particle.depth +
          Math.cos(
            time + index,
          ) * p * 0.24,
      );

      dummy.scale.set(
        radius,
        radius * 0.76,
        radius,
      );

      dummy.updateMatrix();

      target.setMatrixAt(
        index,
        dummy.matrix,
      );
    });

    target.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, particles.length]}
      frustumCulled={false}
    >
      <icosahedronGeometry args={[1, 1]} />

      <meshStandardMaterial
        color="#B4C4DE"
        transparent
        opacity={0.095}
        depthWrite={false}
        roughness={1}
      />
    </instancedMesh>
  );
}

export function LaunchPlatform({
  flight,
}: Props) {
  const lights = useRef<THREE.Group>(null);

  const group = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (group.current) {
      group.current.visible =
        flight.current.elapsed < 13;
    }

    if (!lights.current) {
      return;
    }

    lights.current.children.forEach(
      (child, index) => {
        const intensity =
          0.7 +
          Math.max(
            0,
            Math.sin(
              clock.elapsedTime * 4 -
              index * 0.7,
            ),
          ) * 0.65;

        child.scale.setScalar(intensity);
      },
    );
  });

  return (
    <group ref={group}>
      <mesh position={[0, -0.27, 0]}>
        <cylinderGeometry
          args={[3.8, 4.3, 0.55, 64]}
        />

        <meshPhysicalMaterial
          color="#202A40"
          metalness={0.76}
          roughness={0.42}
          clearcoat={0.18}
        />
      </mesh>

      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry
          args={[2.7, 3.1, 0.18, 64]}
        />

        <meshStandardMaterial
          color="#3B4961"
          metalness={0.9}
          roughness={0.33}
        />
      </mesh>

      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry
          args={[1.22, 1.47, 0.15, 48]}
        />

        <meshStandardMaterial
          color="#121B2B"
          metalness={0.83}
          roughness={0.3}
        />
      </mesh>

      {[1.18, 2.45, 3.55].map(
        (radius) => (
          <mesh
            key={radius}
            position={[0, 0.16, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <torusGeometry
              args={[radius, 0.019, 8, 96]}
            />

            <meshBasicMaterial
              color={[0.16, 1.6, 2.3]}
              toneMapped={false}
            />
          </mesh>
        ),
      )}

      <group ref={lights}>
        {Array.from(
          { length: 24 },
          (_, index) => {
            const angle =
              index / 24 *
              Math.PI *
              2;

            return (
              <mesh
                key={index}
                position={[
                  Math.cos(angle) * 3.32,
                  0.1,
                  Math.sin(angle) * 3.32,
                ]}
              >
                <sphereGeometry
                  args={[0.065, 12, 8]}
                />

                <meshBasicMaterial
                  color={
                    index % 3 === 0
                      ? [3, 0.45, 0.12]
                      : [0.2, 1.9, 3]
                  }
                  toneMapped={false}
                />
              </mesh>
            );
          },
        )}
      </group>

      <SupportTower
        side={-1}
        flight={flight}
      />

      <SupportTower
        side={1}
        flight={flight}
      />

      <PlatformSteam flight={flight} />
    </group>
  );
}
