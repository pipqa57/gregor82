"use client";

import {
  useEffect,
  useMemo,
  useRef,
  type MutableRefObject,
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import {
  StudioEnvironment,
} from "@/components/graphics/StudioEnvironment";

import {
  serverClock,
} from "@/lib/network/clock";

import {
  sound,
} from "@/lib/audio/SoundEngine";

import {
  smoothstep,
} from "@/lib/graphics/procedural";

import type {
  PresentationJob,
} from "@/lib/presentation/timeline";

import {
  WHEEL,
  POCKET_ANGLE,
  polar,
} from "./geometry";

import {
  createRouletteFrame,
  sampleTrajectory,
  SPIN_DURATION,

  type SimulationData,
} from "./physics";

import { RouletteWheel } from "./RouletteWheel";

import { RouletteBall } from "./RouletteBall";

interface Props {
  job?: PresentationJob;

  trajectory: SimulationData | null;

  initialRotor: MutableRefObject<number>;

  initialDeflectors: MutableRefObject<number>;
}

export function RouletteScene({
  job,
  trajectory,
  initialRotor,
  initialDeflectors,
}: Props) {
  const frame = useRef(
    createRouletteFrame(),
  );

  const activeJob =
    useRef<string | null>(null);

  const impactIndex = useRef(0);

  const previousTime = useRef(0);

  const spotlight =
    useRef<THREE.SpotLight>(null);

  const resultGlow =
    useRef<THREE.Mesh>(null);

  const target = useMemo(
    () => new THREE.Object3D(),
    [],
  );

  const rig = useMemo(
    () => ({
      desiredPosition:
        new THREE.Vector3(),

      desiredLook:
        new THREE.Vector3(),

      currentLook:
        new THREE.Vector3(0, 0.35, 0),

      ball:
        new THREE.Vector3(),

      home:
        new THREE.Vector3(0, 8.8, 8.3),

      close:
        new THREE.Vector3(),
    }),
    [],
  );

  useEffect(() => {
    if (spotlight.current) {
      spotlight.current.target = target;
    }
  }, [target]);

  useFrame(({ camera }, rawDelta) => {
    const delta = Math.min(
      0.06,
      rawDelta,
    );

    const now = serverClock.now();

    const data = frame.current;

    if (
      job &&
      trajectory &&
      trajectory.id === job.id
    ) {
      const time = Math.max(
        0,
        (now - job.startsAt) / 1000,
      );

      if (activeJob.current !== job.id) {
        activeJob.current = job.id;

        impactIndex.current = 0;

        previousTime.current = time;

        // После F5 не воспроизводим все старые удары.
        while (
          impactIndex.current <
            trajectory.impacts.length &&
          trajectory.impacts[
            impactIndex.current
          ] < time - 0.06
        ) {
          impactIndex.current += 2;
        }
      }

      sampleTrajectory(
        trajectory,
        time,
        data,
      );

      while (
        impactIndex.current <
          trajectory.impacts.length &&
        trajectory.impacts[
          impactIndex.current
        ] <= time
      ) {
        const index = impactIndex.current;

        const eventAt =
          trajectory.impacts[index];

        const strength =
          trajectory.impacts[index + 1];

        if (
          eventAt >=
            previousTime.current - 0.025 &&
          !document.hidden
        ) {
          sound.ballImpact(
            strength,

            Math.sin(data.ballAngle) * 0.7,
          );
        }

        impactIndex.current += 2;
      }

      previousTime.current = time;

      initialRotor.current =
        data.rotorAngle;

      initialDeflectors.current =
        data.deflectorOffset;
    } else if (
      !job &&
      trajectory &&
      activeJob.current === trajectory.id
    ) {
      activeJob.current = null;

      sampleTrajectory(
        trajectory,
        SPIN_DURATION,
        data,
      );

      initialRotor.current =
        data.rotorAngle;

      initialDeflectors.current =
        data.deflectorOffset;
    }

    if (!job && data.targetIndex >= 0) {
      data.rotorAngle += delta * 0.075;

      data.ballAngle =
        data.rotorAngle +
        data.targetIndex * POCKET_ANGLE;

      data.radius =
        WHEEL.pocketRadius;

      data.height =
        WHEEL.pocketHeight +
        WHEEL.ballRadius;

      initialRotor.current =
        data.rotorAngle;
    }

    polar(
      data.radius,

      data.ballAngle,

      data.height,

      rig.ball,
    );

    const progress =
      job && trajectory?.id === job.id
        ? data.progress
        : data.targetIndex >= 0
          ? 1
          : 0;

    const overhead =
      smoothstep(0.12, 0.65, progress);

    const zoom =
      smoothstep(0.79, 0.98, progress);

    rig.desiredPosition.set(
      0.7 * overhead,

      8.8 + overhead * 1.85,

      8.3 - overhead * 2.75,
    );

    rig.desiredLook.set(
      0,
      0.34,
      0,
    );

    rig.close.set(
      rig.ball.x * 1.12 + 0.5,

      5.2,

      rig.ball.z * 1.12 + 3.25,
    );

    rig.desiredPosition.lerp(
      rig.close,
      zoom,
    );

    rig.desiredLook.lerp(
      rig.ball,
      zoom * 0.88,
    );

    camera.position.lerp(
      rig.desiredPosition,

      1 - Math.exp(-delta * 4.5),
    );

    rig.currentLook.lerp(
      rig.desiredLook,

      1 - Math.exp(-delta * 5.6),
    );

    camera.lookAt(
      rig.currentLook,
    );

    if (camera instanceof THREE.PerspectiveCamera) {
      const fov =
        THREE.MathUtils.damp(
          camera.fov,

          44 - zoom * 11,

          4,

          delta,
        );

      if (Math.abs(fov - camera.fov) > 0.001) {
        camera.fov = fov;

        camera.updateProjectionMatrix();
      }
    }

    if (spotlight.current) {
      spotlight.current.intensity =
        5 + zoom * 45;

      spotlight.current.position.set(
        rig.ball.x * 0.9,
        7,
        rig.ball.z * 0.9,
      );

      target.position.copy(rig.ball);
    }

    if (resultGlow.current) {
      resultGlow.current.visible =
        data.targetIndex >= 0 &&
        progress >= 0.97;

      resultGlow.current.position.copy(
        rig.ball,
      );

      resultGlow.current.position.y =
        WHEEL.pocketHeight +
        0.012;
    }
  }, -2);

  return (
    <>
      <StudioEnvironment warm />

      <ambientLight intensity={0.6} />

      <hemisphereLight
        color="#FFF3D9"
        groundColor="#1B1423"
        intensity={1.15}
      />

      <directionalLight
        position={[5, 10, 4]}
        color="#FFE0B7"
        intensity={2.8}
      />

      <directionalLight
        position={[-6, 4, -3]}
        color="#ABC4FF"
        intensity={1.2}
      />

      <primitive object={target} />

      <spotLight
        ref={spotlight}
        angle={0.27}
        penumbra={0.82}
        color="#FFE1A5"
        distance={14}
        decay={2}
      />

      <mesh position={[0, -0.66, 0]}>
        <cylinderGeometry
          args={[7, 7, 0.2, 96]}
        />

        <meshStandardMaterial
          color="#101923"
          roughness={0.82}
          metalness={0.12}
        />
      </mesh>

      <RouletteWheel frame={frame} />

      <RouletteBall frame={frame} />

      <mesh
        ref={resultGlow}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry
          args={[0.145, 0.175, 48]}
        />

        <meshBasicMaterial
          color={[2.4, 1.48, 0.45]}
          transparent
          opacity={0.75}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </>
  );
}
