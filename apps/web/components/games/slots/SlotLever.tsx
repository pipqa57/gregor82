"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import { useFrame } from "@react-three/fiber";

import { RoundedBox } from "@react-three/drei";

import * as THREE from "three";

import { serverClock } from "@/lib/network/clock";

import {
  sampleLeverAngle,
  type SlotMotionPlan,
} from "./slotMotion";

interface SlotLeverProps {
  plan: SlotMotionPlan | null;
  startsAt: number;

  enabled: boolean;

  onSpin: () => void;
}

export function SlotLever({
  plan,
  startsAt,
  enabled,
  onSpin,
}: SlotLeverProps) {
  const arm = useRef<THREE.Group>(null);

  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (!hovered || !enabled) {
      return;
    }

    const previous = document.body.style.cursor;

    document.body.style.cursor = "pointer";

    return () => {
      document.body.style.cursor = previous;
    };
  }, [hovered, enabled]);

  useFrame((_, delta) => {
    if (!arm.current) return;

    const elapsed = Math.max(
      0,
      serverClock.now() - startsAt,
    );

    const target = plan
      ? sampleLeverAngle(elapsed, plan.turbo)
      : hovered && enabled
        ? 0.07
        : 0;

    arm.current.rotation.x = THREE.MathUtils.damp(
      arm.current.rotation.x,
      target,
      24,
      delta,
    );
  });

  return (
    <group position={[4.87, -0.68, -0.17]}>
      <RoundedBox
        args={[0.62, 0.95, 0.76]}
        radius={0.17}
        smoothness={5}
      >
        <meshPhysicalMaterial
          color="#273248"
          roughness={0.28}
          metalness={0.87}
          clearcoat={0.35}
        />
      </RoundedBox>

      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.26, 0.26, 0.74, 48]} />

        <meshStandardMaterial
          color="#8591A3"
          metalness={0.96}
          roughness={0.22}
        />
      </mesh>

      <group
        ref={arm}
        position={[0.2, 0, 0.19]}
      >
        <mesh position={[0, 0.88, 0]}>
          <cylinderGeometry args={[0.068, 0.083, 1.76, 32]} />

          <meshPhysicalMaterial
            color="#A9B9D5"
            metalness={0.96}
            roughness={0.16}
            clearcoat={0.7}
          />
        </mesh>

        {[0.23, 1.56].map((y) => (
          <mesh
            key={y}
            position={[0, y, 0]}
          >
            <cylinderGeometry args={[0.106, 0.106, 0.12, 32]} />

            <meshStandardMaterial
              color="#47526B"
              metalness={0.91}
              roughness={0.24}
            />
          </mesh>
        ))}

        <group
          position={[0, 1.94, 0]}
          onPointerOver={(event) => {
            event.stopPropagation();

            if (enabled) {
              setHovered(true);
            }
          }}
          onPointerOut={() => setHovered(false)}
          onClick={(event) => {
            event.stopPropagation();

            if (enabled) {
              onSpin();
            }
          }}
        >
          <mesh>
            <sphereGeometry args={[0.32, 48, 32]} />

            <meshPhysicalMaterial
              color={enabled ? "#E51E60" : "#5F304E"}
              emissive="#E50050"
              emissiveIntensity={
                enabled ? (hovered ? 0.65 : 0.22) : 0.04
              }
              metalness={0.43}
              roughness={0.17}
              clearcoat={1}
              clearcoatRoughness={0.09}
            />
          </mesh>

          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.317, 0.012, 10, 56]} />

            <meshStandardMaterial
              emissive="#FF719D"
              emissiveIntensity={hovered ? 3.2 : 1.45}
              color="#FF628F"
              toneMapped={false}
            />
          </mesh>

          {/* Увеличенная область попадания для touch */}

          <mesh>
            <sphereGeometry args={[0.46, 16, 12]} />

            <meshBasicMaterial
              transparent
              opacity={0}
              depthWrite={false}
              colorWrite={false}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}
