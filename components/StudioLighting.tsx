"use client";

import {
  Environment,
  Lightformer
} from "@react-three/drei";

export default function StudioLighting({
  mobile = false
}: {
  mobile?: boolean;
}) {
  return (
    <>
      <Environment
        resolution={mobile ? 128 : 256}
        frames={1}
        background={false}
      >
        <Lightformer
          form="rect"
          intensity={4.5}
          color="#eaf5ff"
          position={[0, 6, 2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[9, 3, 1]}
        />

        <Lightformer
          form="rect"
          intensity={3}
          color="#77aaff"
          position={[-6, 1, 0]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[4, 7, 1]}
        />

        <Lightformer
          form="rect"
          intensity={3.5}
          color="#ffd49a"
          position={[6, 2, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[3, 6, 1]}
        />

        <Lightformer
          form="ring"
          intensity={2}
          color="#7467ff"
          position={[0, -3, -5]}
          scale={5}
        />

        <Lightformer
          form="rect"
          intensity={1.6}
          color="#d0f8ff"
          position={[0, 1, 6]}
          rotation={[0, Math.PI, 0]}
          scale={[5, 2, 1]}
        />
      </Environment>

      <hemisphereLight
        color="#dcecff"
        groundColor="#241833"
        intensity={0.5}
      />

      <directionalLight
        position={[4, 7, 5]}
        intensity={2.4}
        castShadow
        shadow-mapSize-width={mobile ? 512 : 1024}
        shadow-mapSize-height={mobile ? 512 : 1024}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
      />
    </>
  );
}
