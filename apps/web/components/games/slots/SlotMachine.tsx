"use client";

import {
  useEffect,
  useMemo,
} from "react";

import {
  RoundedBox,
} from "@react-three/drei";

import * as THREE from "three";

import {
  ProceduralLabel,
} from "@/components/graphics/ProceduralLabel";

import {
  REEL_CENTER_Y,
  REEL_PITCH,
  WINDOW_HALF_HEIGHT,
} from "./slotGeometry";

import {
  createBrushedMetalTexture,
} from "./slotTextures";

interface RailProps {
  position: [number, number, number];
  width: number;
  height: number;
  color: string;
  strength?: number;
}

function NeonRail({
  position,
  width,
  height,
  color,
  strength = 2.4,
}: RailProps) {
  return (
    <RoundedBox
      args={[width, height, 0.045]}
      position={position}
      radius={Math.min(height, width) * 0.38}
      smoothness={3}
    >
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={strength}
        roughness={0.22}
        metalness={0.22}
        toneMapped={false}
      />
    </RoundedBox>
  );
}

function Fastener({
  x,
  y,
}: {
  x: number;
  y: number;
}) {
  return (
    <group position={[x, y, 0.26]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.079, 0.079, 0.046, 24]} />

        <meshStandardMaterial
          color="#89919D"
          metalness={0.95}
          roughness={0.2}
        />
      </mesh>

      <RoundedBox
        args={[0.085, 0.013, 0.012]}
        position={[0, 0, 0.028]}
        radius={0.005}
        smoothness={2}
      >
        <meshStandardMaterial
          color="#111622"
          metalness={0.85}
          roughness={0.46}
        />
      </RoundedBox>
    </group>
  );
}

export function SlotMachine() {
  const metalTexture = useMemo(
    createBrushedMetalTexture,
    [],
  );

  const metal = useMemo(
    () => new THREE.MeshPhysicalMaterial({
      color: "#657189",

      map: metalTexture,

      metalness: 0.88,
      roughness: 0.37,

      clearcoat: 0.32,
      clearcoatRoughness: 0.27,

      envMapIntensity: 1.35,
    }),
    [metalTexture],
  );

  const innerMetal = useMemo(
    () => new THREE.MeshPhysicalMaterial({
      color: "#202D45",
      metalness: 0.76,
      roughness: 0.31,

      clearcoat: 0.44,
      clearcoatRoughness: 0.25,
    }),
    [],
  );

  useEffect(() => {
    return () => {
      metal.dispose();
      innerMetal.dispose();
      metalTexture.dispose();
    };
  }, [metal, innerMetal, metalTexture]);

  return (
    <group>
      {/* Задняя несущая панель */}

      <RoundedBox
        args={[9.38, 5.8, 0.7]}
        radius={0.36}
        smoothness={6}
        position={[0, 0, -5.58]}
        material={metal}
      />

      {/* Верхняя консоль */}

      <RoundedBox
        args={[9.28, 1.14, 5.2]}
        radius={0.24}
        smoothness={5}
        position={[
          0,
          REEL_CENTER_Y + WINDOW_HALF_HEIGHT + 0.57,
          -2.54,
        ]}
        material={metal}
      />

      {/* Нижний цоколь */}

      <RoundedBox
        args={[9.28, 1.15, 5.2]}
        radius={0.24}
        smoothness={5}
        position={[
          0,
          REEL_CENTER_Y - WINDOW_HALF_HEIGHT - 0.575,
          -2.54,
        ]}
        material={metal}
      />

      {/* Боковые стойки */}

      {[-1, 1].map((side) => (
        <group key={side}>
          <RoundedBox
            args={[0.61, 5.15, 5.2]}
            radius={0.21}
            smoothness={5}
            position={[side * 4.34, 0.08, -2.54]}
            material={metal}
          />

          <RoundedBox
            args={[0.18, 3.5, 0.14]}
            radius={0.055}
            smoothness={4}
            position={[side * 4.25, 0.08, 0.105]}
            material={innerMetal}
          />

          <NeonRail
            width={0.034}
            height={3.1}
            color={side < 0 ? "#50E9FF" : "#B775FF"}
            position={[side * 4.25, 0.08, 0.19]}
          />

          <Fastener x={side * 4.42} y={2.25} />

          <Fastener x={side * 4.42} y={-2.1} />
        </group>
      ))}

      {/* Верхняя оптическая рамка */}

      <RoundedBox
        args={[8.12, 0.19, 0.18]}
        radius={0.063}
        smoothness={4}
        position={[
          0,
          REEL_CENTER_Y + WINDOW_HALF_HEIGHT + 0.06,
          0.07,
        ]}
        material={innerMetal}
      />

      <RoundedBox
        args={[8.12, 0.19, 0.18]}
        radius={0.063}
        smoothness={4}
        position={[
          0,
          REEL_CENTER_Y - WINDOW_HALF_HEIGHT - 0.06,
          0.07,
        ]}
        material={innerMetal}
      />

      {/* Разделители барабанов */}

      {[-1.5, -0.5, 0.5, 1.5].map((value) => (
        <RoundedBox
          key={value}
          args={[
            0.062,
            WINDOW_HALF_HEIGHT * 2,
            0.13,
          ]}
          position={[
            value * REEL_PITCH,
            REEL_CENTER_Y,
            0.045,
          ]}
          radius={0.024}
          smoothness={3}
          material={innerMetal}
        />
      ))}

      <NeonRail
        width={7.8}
        height={0.027}
        position={[0, 1.63, 0.18]}
        color="#62EDFF"
        strength={2.7}
      />

      <NeonRail
        width={7.8}
        height={0.027}
        position={[0, -1.47, 0.18]}
        color="#AE76FF"
        strength={2.7}
      />

      {/* Верхний стеклянный дисплей */}

      <RoundedBox
        args={[6.7, 0.74, 0.11]}
        position={[0, 2.115, 0.115]}
        radius={0.17}
        smoothness={6}
      >
        <meshPhysicalMaterial
          color="#080E1C"
          metalness={0.52}
          roughness={0.16}
          clearcoat={1}
          clearcoatRoughness={0.18}
        />
      </RoundedBox>

      <ProceduralLabel
        text="N E O N   F O R T U N E"
        position={[0, 2.11, 0.19]}
        width={5.9}
        height={0.42}
        color="#C8F9FF"
        glow="#36DFFF"
      />

      {/* Нижний декоративный блок */}

      <RoundedBox
        args={[5.7, 0.63, 0.14]}
        position={[0, -2.0, 0.14]}
        radius={0.15}
        smoothness={5}
      >
        <meshPhysicalMaterial
          color="#070C17"
          metalness={0.48}
          roughness={0.2}
          clearcoat={0.95}
        />
      </RoundedBox>

      <ProceduralLabel
        text="10 LINES   •   PROVABLY FAIR"
        position={[0, -2.0, 0.23]}
        width={4.7}
        height={0.29}
        color="#A99BFF"
        glow="#8358FF"
      />

      {/* Встроенные световые индикаторы */}

      {Array.from({ length: 8 }, (_, index) => (
        <NeonRail
          key={index}
          width={0.12}
          height={0.034}
          color={index < 4 ? "#55E8FF" : "#A77FFF"}
          strength={1.7}
          position={[
            (index < 4 ? -3.92 : 3.38) +
              (index % 4) * 0.18,
            -2.01,
            0.18,
          ]}
        />
      ))}

      {/* Единое защитное стекло */}

      <RoundedBox
        args={[8.06, 2.91, 0.035]}
        radius={0.016}
        smoothness={3}
        position={[0, REEL_CENTER_Y, 0.235]}
        renderOrder={4}
      >
        <meshPhysicalMaterial
          color="#A3CFFF"
          transparent
          opacity={0.046}
          metalness={0.12}
          roughness={0.14}
          clearcoat={1}
          depthWrite={false}
          envMapIntensity={0.55}
        />
      </RoundedBox>
    </group>
  );
}
