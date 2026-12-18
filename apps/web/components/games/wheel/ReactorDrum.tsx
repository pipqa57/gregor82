"use client";

import {
  useEffect,
  useMemo,
  useRef,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import {
  MULTIPLIER_SCALE,
  type WheelSector,
} from "@orbit/shared";

import {
  ProceduralLabel,
} from "@/components/graphics/ProceduralLabel";

function sectorColor(multiplier: number) {
  if (multiplier >= 50 * MULTIPLIER_SCALE) {
    return "#ffb934";
  }

  if (multiplier >= 2 * MULTIPLIER_SCALE) {
    return "#38eab2";
  }

  if (multiplier >= MULTIPLIER_SCALE) {
    return "#6567ed";
  }

  return "#28354d";
}

function createSectorGeometry(
  startAngle: number,
  endAngle: number,
) {
  const gap = Math.min(
    0.009,
    (endAngle - startAngle) * 0.12,
  );

  const start = startAngle + gap * 0.5;
  const end = endAngle - gap * 0.5;

  const inner = 1.27;
  const outer = 3.35;

  const shape = new THREE.Shape();

  shape.moveTo(
    Math.cos(start) * inner,
    Math.sin(start) * inner,
  );

  shape.lineTo(
    Math.cos(start) * outer,
    Math.sin(start) * outer,
  );

  shape.absarc(0, 0, outer, start, end, false);

  shape.lineTo(
    Math.cos(end) * inner,
    Math.sin(end) * inner,
  );

  shape.absarc(0, 0, inner, end, start, true);

  shape.closePath();

  const bevel = Math.min(
    0.029,
    (end - start) * inner * 0.14,
  );

  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: bevel,
    bevelThickness: 0.026,
    curveSegments: 16,
  });
}

interface ReactorSectorProps {
  sector: WheelSector;
  highlighted: boolean;
}

function ReactorSector({
  sector,
  highlighted,
}: ReactorSectorProps) {
  const material =
    useRef<THREE.MeshPhysicalMaterial>(null!);

  const geometry = useMemo(
    () => createSectorGeometry(
      sector.startAngle,
      sector.endAngle,
    ),
    [sector],
  );

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  const color = sectorColor(sector.multiplier);

  const angle = sector.centerAngle;

  const width =
    sector.endAngle - sector.startAngle;

  const narrow = width < 0.13;

  const radius = narrow ? 3.99 : 2.48;

  const multiplier =
    sector.multiplier / MULTIPLIER_SCALE;

  const label = `${Number(multiplier.toFixed(2))}×`;

  useFrame(({ clock }, delta) => {
    const target = highlighted
      ? 1.8 + Math.sin(clock.elapsedTime * 7) * 0.5
      : multiplier >= 50
        ? 0.83
        : multiplier > 0
          ? 0.34
          : 0.08;

    material.current.emissiveIntensity =
      THREE.MathUtils.damp(
        material.current.emissiveIntensity,
        target,
        12,
        delta,
      );
  });

  return (
    <group>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial
          ref={material}
          color={color}
          emissive={color}
          emissiveIntensity={0.32}
          metalness={0.51}
          roughness={0.21}
          clearcoat={1}
          clearcoatRoughness={0.08}
        />
      </mesh>

      <ProceduralLabel
        text={label}
        width={
          narrow
            ? 0.61
            : Math.min(0.81, width * 2.2)
        }
        height={narrow ? 0.25 : 0.32}
        position={[
          Math.cos(angle) * radius,
          Math.sin(angle) * radius,
          0.25,
        ]}
        rotation={[0, 0, angle - Math.PI / 2]}
        glow={color}
      />

      {narrow && (
        <mesh
          position={[
            Math.cos(angle) * 3.59,
            Math.sin(angle) * 3.59,
            0.25,
          ]}
          rotation={[0, 0, angle]}
        >
          <boxGeometry args={[0.62, 0.015, 0.022]} />

          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={1.9}
          />
        </mesh>
      )}
    </group>
  );
}

interface ReactorDrumProps {
  sectors: WheelSector[];

  highlighted: number | null;
}

export function ReactorDrum({
  sectors,
  highlighted,
}: ReactorDrumProps) {
  return (
    <group>
      <mesh
        position={[0, 0, -0.21]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <cylinderGeometry args={[3.56, 3.61, 0.48, 128]} />

        <meshPhysicalMaterial
          color="#152238"
          metalness={0.93}
          roughness={0.21}
          clearcoat={0.9}
        />
      </mesh>

      {sectors.map((sector) => (
        <ReactorSector
          key={sector.index}
          sector={sector}
          highlighted={highlighted === sector.index}
        />
      ))}

      {[1.19, 3.43, 3.56].map((radius, index) => (
        <mesh
          key={radius}
          position={[0, 0, 0.055]}
        >
          <torusGeometry
            args={[
              radius,
              index === 1 ? 0.087 : 0.054,
              14,
              160,
            ]}
          />

          <meshPhysicalMaterial
            color={index === 1 ? "#cfb486" : "#7093a8"}
            metalness={0.98}
            roughness={0.19}
            clearcoat={1}
          />
        </mesh>
      ))}

      {sectors.map((sector) => {
        const angle = sector.startAngle;

        return (
          <group
            key={sector.index}
            position={[
              Math.cos(angle) * 3.47,
              Math.sin(angle) * 3.47,
              0.2,
            ]}
          >
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry
                args={[0.035, 0.045, 0.29, 12]}
              />

              <meshPhysicalMaterial
                color="#cbd3dd"
                metalness={0.98}
                roughness={0.18}
                clearcoat={1}
              />
            </mesh>

            <mesh position={[0, 0, 0.15]}>
              <sphereGeometry args={[0.046, 12, 8]} />

              <meshStandardMaterial
                color="#ffdb96"
                emissive="#ffb545"
                emissiveIntensity={0.73}
                metalness={0.72}
                roughness={0.17}
              />
            </mesh>
          </group>
        );
      })}

      <mesh
        rotation={[Math.PI / 2, 0, 0]}
        position={[0, 0, 0.12]}
      >
        <cylinderGeometry args={[1.11, 1.24, 0.34, 80]} />

        <meshPhysicalMaterial
          color="#25384d"
          metalness={0.96}
          roughness={0.2}
          clearcoat={1}
        />
      </mesh>

      <mesh position={[0, 0, 0.315]}>
        <torusGeometry args={[0.91, 0.035, 10, 80]} />

        <meshStandardMaterial
          color="#46e9ff"
          emissive="#29d6ff"
          emissiveIntensity={2.6}
        />
      </mesh>

      <mesh
        position={[0, 0, 0.32]}
        rotation={[0, 0, Math.PI / 6]}
      >
        <circleGeometry args={[0.77, 6]} />

        <meshPhysicalMaterial
          color="#0a1227"
          metalness={0.72}
          roughness={0.18}
          clearcoat={1}
        />
      </mesh>

      <mesh position={[0, 0, 0.35]}>
        <octahedronGeometry args={[0.39, 0]} />

        <meshPhysicalMaterial
          color="#61e7ff"
          emissive="#269bff"
          emissiveIntensity={0.8}
          metalness={0.55}
          roughness={0.1}
          clearcoat={1}
          flatShading
        />
      </mesh>
    </group>
  );
}
