"use client";

import {
  useMemo,
  useRef,
} from "react";

import { Html } from "@react-three/drei";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import {
  formatCredits,
  type BetView,
} from "@orbit/shared";

import { useOrbit } from "@/stores/orbit";

import {
  serverClock,
} from "@/lib/network/clock";

import {
  sampleFlightPosition,
} from "./flight";

function Capsule({
  bet,
  startsAt,
}: {
  bet: BetView;

  startsAt: number;
}) {
  const root =
    useRef<THREE.Group>(null);

  const origin = useMemo(() => {
    const seconds = Math.max(
      0,
      (
        (bet.settledAt ?? startsAt) -
        startsAt
      ) / 1000,
    );

    return sampleFlightPosition(
      seconds,
      new THREE.Vector3(),
    );
  }, [bet.settledAt, startsAt]);

  useFrame(() => {
    if (!root.current || !bet.settledAt) {
      return;
    }

    const age =
      (
        serverClock.now() -
        bet.settledAt
      ) / 1000;

    root.current.visible =
      age >= 0 &&
      age < 2.8;

    if (!root.current.visible) {
      return;
    }

    const side = bet.slot === 0 ? -1 : 1;

    root.current.position.set(
      origin.x +
        side *
          (0.57 + age * 1.95),

      origin.y +
        age * 1.35 -
        age * age * 0.82,

      origin.z +
        0.55 +
        age * 0.42,
    );

    root.current.rotation.z =
      side * age * 0.85;

    root.current.scale.setScalar(
      Math.min(
        1,
        Math.max(0, (2.8 - age) * 2.5),
      ),
    );
  });

  return (
    <group ref={root}>
      <mesh>
        <capsuleGeometry
          args={[0.14, 0.35, 8, 16]}
        />

        <meshPhysicalMaterial
          color="#67F8BA"
          emissive="#16D68A"
          emissiveIntensity={1.7}
          metalness={0.58}
          roughness={0.15}
          clearcoat={1}
        />
      </mesh>

      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry
          args={[0.165, 0.025, 8, 24]}
        />

        <meshBasicMaterial
          color={[0.15, 3.1, 1.45]}
          toneMapped={false}
        />
      </mesh>

      <pointLight
        color="#46F2AD"
        intensity={2.4}
        distance={3}
      />

      <Html
        position={[0, 0.65, 0]}
        center
        zIndexRange={[15, 10]}
        style={{
          pointerEvents: "none",
        }}
      >
        <div className="numeric whitespace-nowrap rounded-xl border border-orbit-emerald/30 bg-[#071C17]/90 px-3 py-1.5 text-sm font-semibold text-orbit-emerald shadow-emerald">
          +{formatCredits(bet.payout)}
        </div>
      </Html>
    </group>
  );
}

export function CashoutCapsules() {
  const history = useOrbit(
    (state) => state.history,
  );

  const roundId = useOrbit(
    (state) => state.crash?.roundId,
  );

  const startsAt = useOrbit(
    (state) => state.crash?.startsAt,
  );

  if (!roundId || !startsAt) {
    return null;
  }

  return (
    <>
      {history
        .filter(
          (bet) =>
            bet.game === "CRASH" &&
            bet.roundId === roundId &&
            bet.payout > 0 &&
            bet.status === "WON",
        )
        .map((bet) => (
          <Capsule
            key={bet.id}
            bet={bet}
            startsAt={startsAt}
          />
        ))}
    </>
  );
}
