"use client";

import {
  useEffect,
  useMemo,
  useRef
} from "react";

import * as THREE from "three";

import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";

import {
  simulateDice
} from "./physics/dicePhysics";

import {
  TrajectoryPlayer
} from "./physics/trajectory";

import { audio } from "@/client/audio";

import type { BetView } from "@/shared/contracts";

const HALF = Math.PI / 2;

const faces: [
  number,
  [number, number, number]
][] = [
  [1, [0, 0, 0]],
  [2, [-HALF, 0, 0]],
  [3, [0, HALF, 0]],
  [4, [0, -HALF, 0]],
  [5, [HALF, 0, 0]],
  [6, [Math.PI, 0, 0]]
];

const pips: Record<number, [number, number][]> = {
  1: [[0, 0]],

  2: [[-1, 1], [1, -1]],

  3: [[-1, 1], [0, 0], [1, -1]],

  4: [
    [-1, 1], [1, 1],
    [-1, -1], [1, -1]
  ],

  5: [
    [-1, 1], [1, 1],
    [0, 0],
    [-1, -1], [1, -1]
  ],

  6: [
    [-1, 1], [1, 1],
    [-1, 0], [1, 0],
    [-1, -1], [1, -1]
  ]
};

function DiceMarkings() {
  return (
    <>
      {faces.map(([number, rotation]) => (
        <group key={number} rotation={rotation}>
          {pips[number].map(([x, y], index) => (
            <mesh
              key={index}
              position={[x * 0.35, y * 0.35, 0.676]}
              scale={[1, 1, 0.19]}
            >
              <sphereGeometry args={[0.091, 24, 12]} />

              <meshPhysicalMaterial
                color={
                  number === 1
                    ? "#d62048"
                    : "#080e20"
                }
                clearcoat={0.75}
                clearcoatRoughness={0.18}
                roughness={0.25}
              />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

interface Props {
  bet?: BetView;
  onComplete?: () => void;
}

export default function Dice({
  bet,
  onComplete
}: Props) {
  const dice = useRef<THREE.Group>(null!);
  const markings = useRef<THREE.Group>(null!);

  const elapsed = useRef(0);
  const completed = useRef(false);
  const impact = useRef(0);

  const result = bet?.outcome;

  const simulation = useMemo(() => {
    if (!result || result < 1 || result > 6) {
      return null;
    }

    return simulateDice(result);
  }, [bet?.id, result]);

  const player = useMemo(
    () => simulation
      ? new TrajectoryPlayer(simulation)
      : null,
    [simulation]
  );

  const cameraTarget = useMemo(
    () => new THREE.Vector3(),
    []
  );

  const cameraPosition = useMemo(
    () => new THREE.Vector3(),
    []
  );

  useEffect(() => {
    elapsed.current = 0;
    completed.current = false;
    impact.current = 0;

    if (simulation) {
      markings.current.quaternion.copy(
        simulation.markingRotation
      );
    }
  }, [simulation]);

  useFrame(({ camera }, delta) => {
    elapsed.current += Math.min(delta, 0.05);

    if (player && simulation) {
      const finished = player.apply(
        dice.current,
        elapsed.current
      );

      while (
        impact.current < simulation.impacts.length &&
        elapsed.current >= simulation.impacts[impact.current]
      ) {
        audio.tick();
        impact.current++;
      }

      if (finished && !completed.current) {
        completed.current = true;
        onComplete?.();
      }
    }

    const resting = completed.current || !simulation;

    cameraTarget.copy(dice.current.position);

    if (resting) {
      cameraPosition.set(
        cameraTarget.x + 1.1,
        cameraTarget.y + 4.0,
        cameraTarget.z + 2.5
      );
    } else {
      cameraPosition.set(0, 4.4, 7.6);
    }

    camera.position.lerp(
      cameraPosition,
      1 - Math.exp(-delta * 3.8)
    );

    camera.lookAt(
      resting ? cameraTarget.x : 0,
      resting ? cameraTarget.y : 0,
      resting ? cameraTarget.z : 0
    );
  });

  return (
    <>
      <group ref={dice} position={[0, -0.52, 0]}>
        <RoundedBox
          args={[1.36, 1.36, 1.36]}
          radius={0.13}
          smoothness={7}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            color="#e4ebf5"
            roughness={0.21}
            metalness={0.02}
            clearcoat={0.93}
            clearcoatRoughness={0.11}
            envMapIntensity={1.4}
          />
        </RoundedBox>

        <group ref={markings}>
          <DiceMarkings />
        </group>
      </group>

      <RoundedBox
        args={[6.4, 0.35, 4.4]}
        radius={0.13}
        smoothness={5}
        position={[0, -1.385, 0]}
        receiveShadow
      >
        <meshStandardMaterial
          color="#123e37"
          roughness={0.95}
          metalness={0.02}
        />
      </RoundedBox>

      {[-1, 1].map(side => (
        <group key={side}>
          <RoundedBox
            args={[0.3, 0.5, 4.6]}
            radius={0.06}
            smoothness={4}
            position={[side * 3.2, -1.03, 0]}
            castShadow
          >
            <meshPhysicalMaterial
              color="#314156"
              metalness={0.83}
              roughness={0.3}
            />
          </RoundedBox>

          <RoundedBox
            args={[6.4, 0.5, 0.3]}
            radius={0.06}
            smoothness={4}
            position={[0, -1.03, side * 2.2]}
            castShadow
          >
            <meshPhysicalMaterial
              color="#314156"
              metalness={0.83}
              roughness={0.3}
            />
          </RoundedBox>
        </group>
      ))}
    </>
  );
}
