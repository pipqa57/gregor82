"use client";

import {
  Environment,
  Lightformer,
} from "@react-three/drei";

interface StudioEnvironmentProps {
  warm?: boolean;
}

export function StudioEnvironment({
  warm = false,
}: StudioEnvironmentProps) {
  return (
    <Environment
      frames={1}
      resolution={256}
      background={false}
    >
      <color
        attach="background"
        args={["#0a0d18"]}
      />

      <Lightformer
        form="rect"
        intensity={3.5}
        position={[0, 8, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[12, 5, 1]}
        color={warm ? "#FFE5BF" : "#DDEAFF"}
      />

      <Lightformer
        form="rect"
        intensity={4}
        position={[-7, 2, 0]}
        rotation={[0, Math.PI / 2, 0]}
        scale={[6, 1.5, 1]}
        color="#8ACBFF"
      />

      <Lightformer
        form="rect"
        intensity={3}
        position={[7, 3, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        scale={[6, 2, 1]}
        color={warm ? "#FFBA68" : "#B19BFF"}
      />

      <Lightformer
        form="rect"
        intensity={2.5}
        position={[0, 1, -7]}
        scale={[9, 3, 1]}
        color="#9CACFF"
      />

      <Lightformer
        form="ring"
        intensity={4}
        position={[0, 5, 4]}
        rotation={[-0.9, 0, 0]}
        scale={4}
        color="#FFFFFF"
      />
    </Environment>
  );
}
