"use client";

import { RoundedBox } from "@react-three/drei";

import { diceWins } from "@orbit/shared";

import {
  ProceduralLabel,
} from "@/components/graphics/ProceduralLabel";

interface ChanceScaleProps {
  threshold: number;
  direction: "OVER" | "UNDER";
  result: number | null;
}

export function ChanceScale({
  threshold,
  direction,
  result,
}: ChanceScaleProps) {
  return (
    <group position={[0, 0.12, 2.52]}>
      {Array.from({ length: 11 }, (_, index) => {
        const sum = index + 2;

        const winning = diceWins(
          sum,
          direction,
          threshold,
        );

        const active = result === sum;

        const color = winning
          ? "#35ed9c"
          : "#ff4667";

        return (
          <group
            key={sum}
            position={[
              (index - 5) * 0.561,
              active ? 0.15 : 0,
              0,
            ]}
          >
            <RoundedBox
              args={[0.515, 0.1, 0.42]}
              radius={0.038}
              smoothness={3}
            >
              <meshPhysicalMaterial
                color={color}
                emissive={color}
                emissiveIntensity={
                  active ? 3.1 : 0.47
                }
                metalness={0.5}
                roughness={0.24}
                clearcoat={1}
              />
            </RoundedBox>

            <ProceduralLabel
              text={String(sum)}
              position={[0, 0.059, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              width={0.42}
              height={0.27}
              glow={color}
            />
          </group>
        );
      })}
    </group>
  );
}
