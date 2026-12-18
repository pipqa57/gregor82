"use client";

import {
  useEffect,
  useMemo,
  useRef,
} from "react";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { damp } from "@/lib/graphics/procedural";
import { serverClock } from "@/lib/network/clock";

import { Emerald } from "./Emerald";
import { CyberMine } from "./CyberMine";

export type VaultContent =
  | "CLOSED"
  | "EMERALD"
  | "MINE";

export function createVaultGeometry() {
  const shape = new THREE.Shape();

  const half = 0.456;
  const radius = 0.105;

  shape.moveTo(-half + radius, -half);

  shape.lineTo(half - radius, -half);

  shape.quadraticCurveTo(
    half,
    -half,
    half,
    -half + radius,
  );

  shape.lineTo(half, half - radius);

  shape.quadraticCurveTo(
    half,
    half,
    half - radius,
    half,
  );

  shape.lineTo(-half + radius, half);

  shape.quadraticCurveTo(
    -half,
    half,
    -half,
    half - radius,
  );

  shape.lineTo(-half, -half + radius);

  shape.quadraticCurveTo(
    -half,
    -half,
    -half + radius,
    -half,
  );

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.105,
    bevelEnabled: true,
    bevelSegments: 4,
    bevelSize: 0.038,
    bevelThickness: 0.036,
    curveSegments: 8,
  });

  geometry.center();
  geometry.rotateX(-Math.PI / 2);

  return geometry;
}

interface VaultCellProps {
  index: number;
  geometry: THREE.ExtrudeGeometry;

  content: VaultContent;

  revealAt: number;
  exploded: boolean;
  muted: boolean;

  interactive: boolean;
  onReveal: (cell: number) => void;
}

export function VaultCell({
  index,
  geometry,
  content,
  revealAt,
  exploded,
  muted,
  interactive,
  onReveal,
}: VaultCellProps) {
  const root = useRef<THREE.Group>(null!);

  const lid = useRef<THREE.Group>(null!);
  const contents = useRef<THREE.Group>(null!);

  const edge =
    useRef<THREE.MeshStandardMaterial>(null!);

  const hover = useRef(false);

  const pointer = useMemo(
    () => new THREE.Vector2(),
    [],
  );

  const edges = useMemo(
    () => new THREE.EdgesGeometry(geometry, 31),
    [geometry],
  );

  useEffect(() => {
    return () => edges.dispose();
  }, [edges]);

  useEffect(() => {
    if (!interactive) {
      hover.current = false;
    }
  }, [interactive]);

  useEffect(() => {
    return () => {
      if (hover.current) {
        document.body.style.cursor = "";
      }
    };
  }, []);

  useFrame(({ clock }, delta) => {
    const now = serverClock.now();

    const opened = content !== "CLOSED";

    const elapsed = now - revealAt;

    const progress = !opened
      ? 0
      : exploded
        ? Math.min(1, Math.max(0, elapsed / 100))
        : Math.min(1, Math.max(0, elapsed / 420));

    const eased = 1 - (1 - progress) ** 3;

    const activeHover =
      interactive && hover.current && !opened;

    const hoverHeight = activeHover ? 0.13 : 0;

    root.current.position.y = damp(
      root.current.position.y,
      hoverHeight +
        Math.sin(clock.elapsedTime * 1.4 + index) *
          0.013,
      16,
      delta,
    );

    lid.current.rotation.x =
      eased * Math.PI +
      (activeHover ? pointer.y * 0.14 : 0);

    lid.current.rotation.z = damp(
      lid.current.rotation.z,
      activeHover ? -pointer.x * 0.15 : 0,
      14,
      delta,
    );

    lid.current.position.y =
      0.13 +
      Math.sin(progress * Math.PI) * 0.28 -
      eased * 0.15;

    lid.current.visible = progress < 0.54;

    edge.current.emissiveIntensity = damp(
      edge.current.emissiveIntensity,
      activeHover ? 3.2 : 0.48,
      16,
      delta,
    );

    const reveal = exploded
      ? Math.min(1, Math.max(0, elapsed / 45))
      : Math.min(
          1,
          Math.max(0, (progress - 0.42) / 0.58),
        );

    contents.current.visible =
      opened &&
      reveal > 0 &&
      (
        !exploded ||
        elapsed < 150 ||
        elapsed > 880
      );

    contents.current.scale.setScalar(
      1 - (1 - reveal) ** 3,
    );
  });

  const column = index % 5;
  const row = Math.floor(index / 5);

  return (
    <group
      ref={root}
      position={[
        (column - 2) * 1.12,
        0,
        (row - 2) * 1.12,
      ]}
    >
      <mesh
        geometry={geometry}
        position={[0, -0.075, 0]}
        scale={[1.055, 0.65, 1.055]}
      >
        <meshStandardMaterial
          color="#101c2a"
          metalness={0.83}
          roughness={0.29}
          emissive={
            content === "MINE"
              ? "#2b0715"
              : "#08232d"
          }
          emissiveIntensity={0.35}
        />
      </mesh>

      <group ref={lid}>
        <mesh
          geometry={geometry}
          onPointerOver={(event) => {
            if (!interactive) return;

            event.stopPropagation();

            hover.current = true;

            document.body.style.cursor = "pointer";
          }}
          onPointerMove={(event) => {
            if (!interactive) return;

            const local = event.object.worldToLocal(
              event.point.clone(),
            );

            pointer.set(
              THREE.MathUtils.clamp(local.x * 2, -1, 1),
              THREE.MathUtils.clamp(local.z * 2, -1, 1),
            );
          }}
          onPointerOut={() => {
            hover.current = false;
            document.body.style.cursor = "";
          }}
          onClick={(event) => {
            event.stopPropagation();

            if (interactive && content === "CLOSED") {
              hover.current = false;
              document.body.style.cursor = "";

              onReveal(index);
            }
          }}
        >
          <meshPhysicalMaterial
            color="#17273a"
            metalness={0.63}
            roughness={0.19}
            clearcoat={1}
            clearcoatRoughness={0.09}
            reflectivity={0.88}
          />
        </mesh>

        <lineSegments geometry={edges}>
          <lineBasicMaterial
            color="#6b9db9"
            transparent
            opacity={0.52}
          />
        </lineSegments>

        <mesh position={[0, 0.094, 0]}>
          <cylinderGeometry args={[0.15, 0.15, 0.014, 8]} />

          <meshPhysicalMaterial
            color="#101b2e"
            metalness={0.91}
            roughness={0.23}
            clearcoat={0.9}
          />
        </mesh>

        <mesh
          rotation={[-Math.PI / 2, 0, Math.PI / 4]}
          position={[0, 0.108, 0]}
        >
          <torusGeometry args={[0.12, 0.012, 6, 8]} />

          <meshStandardMaterial
            ref={edge}
            color="#55e8ff"
            emissive="#45caff"
            emissiveIntensity={0.48}
          />
        </mesh>
      </group>

      <group ref={contents} visible={false}>
        {content === "EMERALD" && (
          <Emerald index={index} muted={muted} />
        )}

        {content === "MINE" && (
          <CyberMine
            exploded={exploded}
            startsAt={revealAt}
            muted={muted}
          />
        )}
      </group>
    </group>
  );
}
