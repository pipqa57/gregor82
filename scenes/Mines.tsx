"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import * as THREE from "three";

import { useFrame } from "@react-three/fiber";

import { RoundedBox } from "@react-three/drei";

import ParticleBurst from "./effects/ParticleBurst";

import { audio } from "@/client/audio";

import type {
  MineView,
  BetView
} from "@/shared/contracts";

function coords(
  index: number
): [number, number, number] {
  return [
    (index % 5 - 2) * 1.02,
    (2 - Math.floor(index / 5)) * 1.02,
    0
  ];
}

function Gem() {
  return (
    <group>
      <mesh rotation={[0, Math.PI / 4, 0]}>
        <octahedronGeometry args={[0.315, 0]} />

        <meshPhysicalMaterial
          color="#31ffc5"
          emissive="#00c68d"
          emissiveIntensity={0.65}
          transmission={0.32}
          thickness={0.7}
          ior={1.6}
          roughness={0.075}
          metalness={0.08}
          clearcoat={1}
          flatShading
          envMapIntensity={1.8}
        />
      </mesh>

      <mesh scale={0.68}>
        <octahedronGeometry args={[0.315, 0]} />

        <meshStandardMaterial
          color="#92ffe8"
          emissive="#04fbb0"
          emissiveIntensity={1.3}
          flatShading
        />
      </mesh>
    </group>
  );
}

function Mine() {
  return (
    <group>
      <mesh castShadow>
        <sphereGeometry args={[0.255, 32, 24]} />

        <meshPhysicalMaterial
          color="#251729"
          metalness={0.82}
          roughness={0.24}
          clearcoat={0.55}
        />
      </mesh>

      {Array.from({ length: 8 }, (_, i) => {
        const a = i / 8 * Math.PI * 2;

        return (
          <mesh
            key={i}
            position={[
              Math.cos(a) * 0.245,
              Math.sin(a) * 0.245,
              0
            ]}
            rotation={[0, 0, a - Math.PI / 2]}
          >
            <coneGeometry args={[0.055, 0.15, 12]} />

            <meshPhysicalMaterial
              color="#667287"
              metalness={0.91}
              roughness={0.22}
            />
          </mesh>
        );
      })}

      <mesh position={[0, 0, 0.23]}>
        <sphereGeometry args={[0.07, 24, 16]} />

        <meshStandardMaterial
          color="#ff345e"
          emissive="#ff1744"
          emissiveIntensity={3}
          toneMapped={false}
        />
      </mesh>

      <mesh>
        <torusGeometry
          args={[0.26, 0.012, 12, 48]}
        />

        <meshStandardMaterial
          color="#d94458"
          emissive="#ff2946"
          emissiveIntensity={0.9}
        />
      </mesh>
    </group>
  );
}

interface TileProps {
  index: number;
  enabled: boolean;
  gem: boolean;
  bomb: boolean;
  delay: number;
  exploding: boolean;
  onOpen: () => void;
}

function Tile({
  index,
  enabled,
  gem,
  bomb,
  delay,
  exploding,
  onOpen
}: TileProps) {
  const group = useRef<THREE.Group>(null!);
  const content = useRef<THREE.Group>(null!);

  const age = useRef(0);

  const [hover, setHover] = useState(false);

  const [x, y] = coords(index);

  useEffect(() => {
    age.current = 0;
    content.current.scale.setScalar(0);
  }, [gem, bomb]);

  useFrame(({ clock }, delta) => {
    age.current += delta;

    const revealed =
      gem || (bomb && age.current >= delay);

    const target = revealed ? 1 : 0;

    const scale = THREE.MathUtils.damp(
      content.current.scale.x,
      target,
      16,
      delta
    );

    content.current.scale.setScalar(scale);

    content.current.position.z =
      0.25 +
      Math.sin(clock.elapsedTime * 3 + index) * 0.035;

    content.current.rotation.y +=
      delta * (gem ? 1.18 : 0.45);

    group.current.position.z = THREE.MathUtils.damp(
      group.current.position.z,
      hover && enabled ? 0.15 : 0,
      14,
      delta
    );
  });

  return (
    <group
      ref={group}
      position={[x, y, 0]}
      onPointerOver={event => {
        event.stopPropagation();
        setHover(true);
      }}
      onPointerOut={() => setHover(false)}
      onClick={event => {
        event.stopPropagation();

        if (enabled) {
          onOpen();
        }
      }}
    >
      <RoundedBox
        args={[0.91, 0.91, 0.22]}
        radius={0.095}
        smoothness={5}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color={
            gem
              ? "#104c40"
              : exploding
                ? "#6d1c35"
                : hover && enabled
                  ? "#3b608e"
                  : "#1a2e48"
          }
          emissive={gem ? "#00af76" : "#10223c"}
          emissiveIntensity={gem ? 0.22 : 0.08}
          metalness={0.53}
          roughness={0.27}
          clearcoat={0.55}
        />
      </RoundedBox>

      <RoundedBox
        args={[0.78, 0.78, 0.035]}
        radius={0.015}
        smoothness={3}
        position={[0, 0, 0.12]}
      >
        <meshStandardMaterial
          color={gem ? "#123e38" : "#203752"}
          metalness={0.36}
          roughness={0.41}
        />
      </RoundedBox>

      <group ref={content} scale={0}>
        {gem && <Gem />}
        {bomb && <Mine />}
      </group>

      {exploding && (
        <ParticleBurst
          position={[0, 0, 0.3]}
          color="#ff6b36"
          count={180}
          duration={1.45}
          delay={delay}
        />
      )}
    </group>
  );
}

interface Props {
  mine: MineView | null;
  result?: BetView;
  onCell: (cell: number) => void;
  onComplete?: () => void;
}

export default function Mines({
  mine,
  result,
  onCell,
  onComplete
}: Props) {
  const age = useRef(0);
  const complete = useRef(false);

  const data = !mine ? result?.mineResult : undefined;

  const exploded = data?.explodedCell ?? null;

  const delays = useMemo(() => {
    const map = new Map<number, number>();

    if (!data) return map;

    const origin = exploded ?? 12;

    const ox = origin % 5;
    const oy = Math.floor(origin / 5);

    const ordered = [...data.positions].sort((a, b) => {
      const da = Math.hypot(
        a % 5 - ox,
        Math.floor(a / 5) - oy
      );

      const db = Math.hypot(
        b % 5 - ox,
        Math.floor(b / 5) - oy
      );

      return da - db;
    });

    ordered.forEach((cell, i) => {
      map.set(
        cell,
        cell === exploded ? 0 : 0.18 + i * 0.075
      );
    });

    return map;
  }, [data, exploded]);

  useEffect(() => {
    age.current = 0;
    complete.current = false;

    if (exploded !== null) {
      audio.explosion();
    }
  }, [result?.id, exploded]);

  useFrame((_, delta) => {
    if (!data || complete.current) return;

    age.current += delta;

    const duration = Math.max(
      1.55,
      0.5 + data.positions.length * 0.075
    );

    if (age.current >= duration) {
      complete.current = true;
      onComplete?.();
    }
  });

  return (
    <group rotation={[-0.17, 0, 0]}>
      {Array.from({ length: 25 }, (_, index) => {
        const gem =
          mine?.opened.includes(index) ??
          data?.opened.includes(index) ??
          false;

        return (
          <Tile
            key={`${mine?.roundId ?? result?.roundId ?? "idle"}-${index}`}
            index={index}
            gem={gem}
            bomb={data?.positions.includes(index) ?? false}
            exploding={index === exploded}
            delay={delays.get(index) ?? 0}
            enabled={Boolean(mine) && !gem}
            onOpen={() => onCell(index)}
          />
        );
      })}
    </group>
  );
}
