"use client";

import {
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { sound } from "@/lib/audio/SoundEngine";
import { serverClock } from "@/lib/network/clock";

import {
  PRESENTATION,
} from "@/lib/presentation/timeline";

import {
  sampleBall,
  type BallPose,
  type BallTrack,
} from "./trajectory";

interface PlinkoBallsProps {
  tracks: BallTrack[];
  impacts: Float64Array;
  landings: Float64Array;
}

function initialPose(): BallPose {
  return {
    x: 0,
    y: 0,
    z: 0,
    scale: 1,
    segment: -1,
    visible: false,
  };
}

export function PlinkoBalls({
  tracks,
  impacts,
  landings,
}: PlinkoBallsProps) {
  const spheres = useRef<THREE.InstancedMesh>(null!);

  const halos = useRef<THREE.InstancedMesh>(null!);

  const object = useMemo(
    () => new THREE.Object3D(),
    [],
  );

  const pose = useMemo(initialPose, []);

  const previous = useRef(
    new Map<string, number>(),
  );

  const capacity = Math.max(1, tracks.length);

  useLayoutEffect(() => {
    spheres.current.instanceMatrix.setUsage(
      THREE.DynamicDrawUsage,
    );

    halos.current.instanceMatrix.setUsage(
      THREE.DynamicDrawUsage,
    );

    const active = new Set(
      tracks.map((track) => track.id),
    );

    for (const key of previous.current.keys()) {
      if (!active.has(key)) {
        previous.current.delete(key);
      }
    }
  }, [tracks]);

  useFrame(() => {
    const now = serverClock.now();

    let visibleCount = 0;

    for (const track of tracks) {
      sampleBall(track, now, pose);

      if (!pose.visible) continue;

      const last = previous.current.get(track.id);

      if (
        pose.segment >= 0 &&
        pose.segment < track.rows &&
        last !== pose.segment
      ) {
        const contactAt =
          track.startsAt +
          PRESENTATION.PLINKO.release +
          pose.segment *
            PRESENTATION.PLINKO.rowDuration;

        const pin = track.pinIndices[pose.segment];

        impacts[pin] = Math.max(
          impacts[pin],
          contactAt,
        );

        if (now - contactAt < 65) {
          sound.pin(
            pose.segment,
            pose.x / 5,
            0.72,
          );
        }
      }

      if (
        pose.segment >= track.rows &&
        last !== track.rows
      ) {
        const bucket = track.ball.bucket;

        landings[bucket] = Math.max(
          landings[bucket],
          track.impactsAt,
        );

        if (now - track.impactsAt < 80) {
          sound.ballImpact(0.9, pose.x / 5);
        }
      }

      previous.current.set(
        track.id,
        Math.min(track.rows, pose.segment),
      );

      const radius =
        Math.min(0.13, track.spacing * 0.21) *
        pose.scale;

      object.position.set(
        pose.x,
        pose.y,
        pose.z,
      );

      object.rotation.set(
        now * 0.003,
        now * 0.002,
        0,
      );

      object.scale.setScalar(radius);

      object.updateMatrix();

      spheres.current.setMatrixAt(
        visibleCount,
        object.matrix,
      );

      object.scale.setScalar(radius * 1.55);

      object.updateMatrix();

      halos.current.setMatrixAt(
        visibleCount,
        object.matrix,
      );

      visibleCount++;
    }

    spheres.current.count = visibleCount;
    halos.current.count = visibleCount;

    spheres.current.instanceMatrix.needsUpdate = true;
    halos.current.instanceMatrix.needsUpdate = true;
  }, -2);

  return (
    <>
      <instancedMesh
        key={`balls-${capacity}`}
        ref={spheres}
        args={[undefined, undefined, capacity]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 24, 16]} />

        <meshPhysicalMaterial
          color="#eaffff"
          emissive="#72ecff"
          emissiveIntensity={2.1}
          metalness={0.32}
          roughness={0.09}
          clearcoat={1}
          clearcoatRoughness={0.05}
        />
      </instancedMesh>

      <instancedMesh
        key={`halos-${capacity}`}
        ref={halos}
        args={[undefined, undefined, capacity]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 14, 10]} />

        <meshBasicMaterial
          color="#63ecff"
          transparent
          opacity={0.19}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </instancedMesh>
    </>
  );
}
