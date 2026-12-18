"use client";

import {
  useEffect,
  useMemo,
  useRef
} from "react";

import * as THREE from "three";

import { useFrame } from "@react-three/fiber";

import { RED, WHEEL } from "@/shared/fair";

import type { BetView } from "@/shared/contracts";

import { createWoodTextures } from "./materials/wood";

import {
  BALL_RADIUS,
  ROULETTE,
  simulateRoulette
} from "./physics/roulettePhysics";

import {
  TrajectoryPlayer
} from "./physics/trajectory";

import { audio } from "@/client/audio";

const TAU = Math.PI * 2;
const STEP = TAU / 37;

function createNumberTexture() {
  const canvas = document.createElement("canvas");

  canvas.width = 2048;
  canvas.height = 2048;

  const context = canvas.getContext("2d")!;

  context.translate(1024, 1024);

  WHEEL.forEach((value, index) => {
    const a = -Math.PI / 2 - index * STEP;

    context.beginPath();

    context.arc(
      0, 0, 1020,
      a - STEP / 2,
      a + STEP / 2
    );

    context.arc(
      0, 0, 530,
      a + STEP / 2,
      a - STEP / 2,
      true
    );

    context.closePath();

    context.fillStyle =
      value === 0
        ? "#008d5d"
        : RED.has(value)
          ? "#b61937"
          : "#10121a";

    context.fill();

    context.strokeStyle = "#b69a60";
    context.lineWidth = 3;

    context.stroke();

    context.save();

    context.rotate(a + Math.PI / 2);

    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "bold 56px Arial";
    context.fillStyle = "#fff6de";

    context.fillText(
      String(value),
      0,
      -830
    );

    context.restore();
  });

  const result = new THREE.CanvasTexture(canvas);

  result.colorSpace = THREE.SRGBColorSpace;
  result.anisotropy = 8;

  return result;
}

function WoodRim() {
  const wood = useMemo(
    () => createWoodTextures(),
    []
  );

  useEffect(() => {
    return () => wood.dispose();
  }, [wood]);

  const profile = useMemo(
    () => [
      new THREE.Vector2(2.55, -0.18),
      new THREE.Vector2(2.55, 0.13),
      new THREE.Vector2(2.59, 0.20),
      new THREE.Vector2(2.67, 0.24),
      new THREE.Vector2(2.79, 0.22),
      new THREE.Vector2(2.88, 0.12),
      new THREE.Vector2(2.91, -0.08),
      new THREE.Vector2(2.86, -0.25),
      new THREE.Vector2(2.69, -0.30),
      new THREE.Vector2(2.55, -0.18)
    ],
    []
  );

  return (
    <group>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[profile, 192]} />

        <meshPhysicalMaterial
          map={wood.color}
          bumpMap={wood.bump}
          bumpScale={0.012}
          roughnessMap={wood.roughness}
          roughness={0.46}
          clearcoat={0.95}
          clearcoatRoughness={0.12}
          metalness={0.015}
          envMapIntensity={1.5}
          side={THREE.DoubleSide}
        />
      </mesh>

      {[2.575, 2.85].map(radius => (
        <mesh
          key={radius}
          position={[0, 0.15, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry
            args={[radius, 0.018, 12, 192]}
          />

          <meshPhysicalMaterial
            color="#d6ac62"
            metalness={0.98}
            roughness={0.19}
          />
        </mesh>
      ))}
    </group>
  );
}

function Turret() {
  return (
    <group>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry
          args={[0.52, 1.32, 0.18, 96]}
        />

        <meshPhysicalMaterial
          color="#63311d"
          roughness={0.24}
          clearcoat={0.95}
        />
      </mesh>

      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry
          args={[0.14, 0.28, 0.37, 48]}
        />

        <meshPhysicalMaterial
          color="#e2bb76"
          metalness={1}
          roughness={0.16}
        />
      </mesh>

      {[0, Math.PI / 2].map(angle => (
        <group key={angle} rotation={[0, angle, 0]}>
          <mesh
            position={[0, 0.46, 0]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          >
            <cylinderGeometry
              args={[0.037, 0.037, 1.38, 24]}
            />

            <meshPhysicalMaterial
              color="#f1cf86"
              metalness={1}
              roughness={0.18}
            />
          </mesh>

          {[-1, 1].map(side => (
            <mesh
              key={side}
              position={[side * 0.69, 0.46, 0]}
              castShadow
            >
              <sphereGeometry args={[0.079, 24, 16]} />

              <meshPhysicalMaterial
                color="#e9b861"
                metalness={1}
                roughness={0.15}
              />
            </mesh>
          ))}
        </group>
      ))}

      <mesh position={[0, 0.55, 0]} castShadow>
        <sphereGeometry args={[0.16, 40, 24]} />

        <meshPhysicalMaterial
          color="#ffe2a2"
          metalness={1}
          roughness={0.13}
        />
      </mesh>
    </group>
  );
}

interface Props {
  bet?: BetView;
  onComplete?: () => void;
}

export default function Roulette({
  bet,
  onComplete
}: Props) {
  const wheel = useRef<THREE.Group>(null!);
  const ball = useRef<THREE.Mesh>(null!);

  const elapsed = useRef(0);
  const done = useRef(false);
  const impact = useRef(0);

  const texture = useMemo(createNumberTexture, []);

  const result = bet?.outcome;

  const simulation = useMemo(() => {
    if (result === undefined || result === null) {
      return null;
    }

    return simulateRoulette(result);
  }, [bet?.id, result]);

  const player = useMemo(
    () => simulation
      ? new TrajectoryPlayer(simulation)
      : null,
    [simulation]
  );

  const target = useMemo(() => new THREE.Vector3(), []);
  const desired = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    elapsed.current = 0;
    done.current = false;
    impact.current = 0;
  }, [simulation]);

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  useFrame(({ camera }, delta) => {
    elapsed.current += Math.min(0.05, delta);

    if (simulation && player) {
      const finished = player.apply(
        ball.current,
        elapsed.current
      );

      const t = Math.min(
        1,
        elapsed.current / simulation.duration
      );

      wheel.current.rotation.y =
        TAU * 1.25 * (1 - (1 - t) ** 3);

      while (
        impact.current < simulation.impacts.length &&
        elapsed.current >= simulation.impacts[impact.current]
      ) {
        audio.tick();
        impact.current++;
      }

      if (finished && !done.current) {
        done.current = true;
        onComplete?.();
      }

      ball.current.getWorldPosition(target);

      const focus = THREE.MathUtils.smoothstep(
        t,
        0.78,
        1
      );

      desired.set(
        target.x * focus * 0.65,
        8.4 - focus * 3.4,
        3.8 + target.z * focus * 0.5
      );

      camera.position.lerp(
        desired,
        1 - Math.exp(-delta * 4)
      );

      camera.lookAt(
        target.x * focus * 0.75,
        0,
        target.z * focus * 0.75
      );
    } else {
      desired.set(0, 8.4, 3.8);

      camera.position.lerp(
        desired,
        1 - Math.exp(-delta * 4)
      );

      camera.lookAt(0, 0, 0);
    }
  });

  return (
    <group>
      <WoodRim />

      <mesh
        position={[0, -0.14, 0]}
        receiveShadow
      >
        <cylinderGeometry
          args={[2.56, 2.60, 0.26, 192]}
        />

        <meshPhysicalMaterial
          color="#3c2218"
          roughness={0.35}
          clearcoat={0.75}
        />
      </mesh>

      <group ref={wheel}>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <circleGeometry args={[2.54, 192]} />

          <meshStandardMaterial
            map={texture}
            metalness={0.08}
            roughness={0.5}
          />
        </mesh>

        {WHEEL.map((number, index) => {
          const angle =
            Math.PI / 2 +
            index * STEP +
            STEP / 2;

          const length =
            ROULETTE.dividerEnd -
            ROULETTE.innerRadius;

          const radius =
            ROULETTE.innerRadius +
            length / 2;

          return (
            <mesh
              key={number}
              position={[
                Math.cos(angle) * radius,
                0.045,
                -Math.sin(angle) * radius
              ]}
              rotation={[0, angle, 0]}
              castShadow
            >
              <boxGeometry
                args={[length, 0.09, 0.024]}
              />

              <meshPhysicalMaterial
                color="#e6be73"
                metalness={0.95}
                roughness={0.2}
              />
            </mesh>
          );
        })}

        <Turret />

        <group rotation={[0, simulation?.offset ?? 0, 0]}>
          {Array.from({ length: 12 }, (_, i) => {
            const a = i / 12 * TAU;

            return (
              <mesh
                key={i}
                position={[
                  Math.cos(a) * ROULETTE.deflectorRadius,
                  0.038,
                  -Math.sin(a) * ROULETTE.deflectorRadius
                ]}
                rotation={[0, a + Math.PI / 4, 0]}
                castShadow
              >
                <boxGeometry
                  args={[0.11, 0.076, 0.11]}
                />

                <meshPhysicalMaterial
                  color="#e8bc6e"
                  metalness={0.98}
                  roughness={0.16}
                />
              </mesh>
            );
          })}

          <mesh
            ref={ball}
            position={[1.6, BALL_RADIUS, 0]}
            castShadow
          >
            <sphereGeometry
              args={[BALL_RADIUS, 48, 32]}
            />

            <meshPhysicalMaterial
              color="#fffbee"
              roughness={0.095}
              clearcoat={1}
              clearcoatRoughness={0.05}
              metalness={0.02}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}
