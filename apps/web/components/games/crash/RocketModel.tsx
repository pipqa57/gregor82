"use client";

import {
  useMemo,
} from "react";

import * as THREE from "three";

function createFin(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();

  shape.moveTo(0.25, -0.35);

  shape.bezierCurveTo(
    0.55,
    -0.5,

    0.88,
    -0.95,

    0.98,
    -1.58,
  );

  shape.quadraticCurveTo(
    0.96,
    -1.72,
    0.82,
    -1.68,
  );

  shape.lineTo(
    0.34,
    -1.38,
  );

  shape.lineTo(
    0.28,
    -0.6,
  );

  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(
    shape,

    {
      depth: 0.065,

      bevelEnabled: true,

      bevelSegments: 3,

      bevelSize: 0.025,

      bevelThickness: 0.025,

      curveSegments: 18,
    },
  );

  geometry.translate(
    0,
    0,
    -0.0325,
  );

  geometry.computeVertexNormals();

  return geometry;
}

function HullRivets() {
  const matrices = useMemo(() => {
    const dummy = new THREE.Object3D();

    const result: THREE.Matrix4[] = [];

    for (const y of [-0.85, 0.2, 0.92]) {
      for (let index = 0; index < 16; index++) {
        const angle =
          index / 16 *
          Math.PI *
          2;

        dummy.position.set(
          Math.cos(angle) * 0.406,
          y,
          Math.sin(angle) * 0.406,
        );

        dummy.scale.setScalar(0.013);

        dummy.updateMatrix();

        result.push(
          dummy.matrix.clone(),
        );
      }
    }

    return result;
  }, []);

  return (
    <instancedMesh
      args={[undefined, undefined, matrices.length]}
      ref={(mesh) => {
        if (!mesh) {
          return;
        }

        matrices.forEach(
          (matrix, index) => {
            mesh.setMatrixAt(
              index,
              matrix,
            );
          },
        );

        mesh.instanceMatrix.needsUpdate = true;
      }}
    >
      <sphereGeometry args={[1, 6, 4]} />

      <meshStandardMaterial
        color="#A8B4C8"
        metalness={0.95}
        roughness={0.19}
      />
    </instancedMesh>
  );
}

export function RocketModel() {
  const geometries = useMemo(() => {
    const hullProfile = [
      [0.29, -1.44],
      [0.37, -1.25],
      [0.405, -0.95],
      [0.411, -0.45],
      [0.411, 0.45],
      [0.398, 0.96],
      [0.36, 1.25],
      [0.32, 1.41],
    ];

    const noseProfile = [
      [0.32, 1.4],
      [0.31, 1.5],
      [0.285, 1.64],
      [0.24, 1.81],
      [0.18, 1.99],
      [0.11, 2.15],
      [0.048, 2.28],
      [0.008, 2.36],
      [0, 2.38],
    ];

    const nozzleProfile = [
      [0.22, -1.28],
      [0.19, -1.42],
      [0.19, -1.51],
      [0.23, -1.66],
      [0.32, -1.81],
      [0.335, -1.88],
      [0.29, -1.88],
      [0.26, -1.79],
      [0.18, -1.57],
      [0.15, -1.48],
    ];

    function lathe(
      points: number[][],
    ) {
      return new THREE.LatheGeometry(
        points.map(
          ([x, y]) =>
            new THREE.Vector2(x, y),
        ),

        64,
      );
    }

    return {
      hull: lathe(hullProfile),

      nose: lathe(noseProfile),

      nozzle: lathe(nozzleProfile),

      fin: createFin(),
    };
  }, []);

  return (
    <group>
      <mesh geometry={geometries.hull}>
        <meshPhysicalMaterial
          color="#E3EAF5"
          metalness={0.68}
          roughness={0.24}
          clearcoat={0.58}
          clearcoatRoughness={0.18}
          envMapIntensity={1.3}
        />
      </mesh>

      <mesh geometry={geometries.nose}>
        <meshPhysicalMaterial
          color="#273E67"
          metalness={0.85}
          roughness={0.17}
          clearcoat={1}
          clearcoatRoughness={0.12}
        />
      </mesh>

      {[
        { y: -1.2, radius: 0.37 },
        { y: -0.91, radius: 0.407 },
        { y: -0.19, radius: 0.414 },
        { y: 0.24, radius: 0.414 },
        { y: 0.94, radius: 0.402 },
        { y: 1.39, radius: 0.325 },
      ].map((ring) => (
        <mesh
          key={ring.y}
          position={[0, ring.y, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry
            args={[
              ring.radius,
              0.014,
              8,
              48,
            ]}
          />

          <meshStandardMaterial
            color="#52627C"
            roughness={0.28}
            metalness={0.92}
          />
        </mesh>
      ))}

      <HullRivets />

      {[0, 1, 2, 3].map((index) => (
        <group
          key={index}
          rotation={[
            0,
            index * Math.PI / 2,
            0,
          ]}
        >
          <mesh geometry={geometries.fin}>
            <meshPhysicalMaterial
              color="#273B63"
              metalness={0.78}
              roughness={0.24}
              clearcoat={0.8}
              side={THREE.DoubleSide}
            />
          </mesh>

          <mesh
            position={[0.407, -0.25, 0]}
          >
            <boxGeometry
              args={[0.012, 1.09, 0.028]}
            />

            <meshStandardMaterial
              color="#46DFFF"
              emissive="#0EC7FF"
              emissiveIntensity={2.5}
              toneMapped={false}
            />
          </mesh>

          <mesh
            position={[0.84, -1.53, 0]}
          >
            <sphereGeometry
              args={[0.034, 12, 8]}
            />

            <meshBasicMaterial
              color={
                index % 2 === 0
                  ? "#FF5A67"
                  : "#55F9FF"
              }
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      <group position={[0, 0.82, 0.377]}>
        <mesh>
          <torusGeometry
            args={[0.165, 0.032, 12, 48]}
          />

          <meshPhysicalMaterial
            color="#9FAFD2"
            metalness={0.94}
            roughness={0.14}
            clearcoat={1}
          />
        </mesh>

        <mesh
          position={[0, 0, 0.015]}
          scale={[1, 1, 0.33]}
        >
          <sphereGeometry
            args={[0.154, 32, 20]}
          />

          <meshPhysicalMaterial
            color="#267FB2"
            emissive="#14ABF2"
            emissiveIntensity={1.35}
            roughness={0.075}
            metalness={0.36}
            clearcoat={1}
          />
        </mesh>

        <mesh
          position={[0, 0, 0.02]}
        >
          <torusGeometry
            args={[0.195, 0.007, 8, 48]}
          />

          <meshBasicMaterial
            color={[0.2, 2.1, 3.2]}
            toneMapped={false}
          />
        </mesh>
      </group>

      <mesh geometry={geometries.nozzle}>
        <meshPhysicalMaterial
          color="#4C5363"
          metalness={0.92}
          roughness={0.27}
          clearcoat={0.35}
          side={THREE.DoubleSide}
        />
      </mesh>

      {[-1.48, -1.6, -1.73].map(
        (y, index) => (
          <mesh
            key={y}
            position={[0, y, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <torusGeometry
              args={[
                0.2 + index * 0.038,
                0.018,
                8,
                40,
              ]}
            />

            <meshStandardMaterial
              color="#78849A"
              roughness={0.3}
              metalness={0.93}
            />
          </mesh>
        ),
      )}

      <mesh
        position={[0, -1.88, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <torusGeometry
          args={[0.305, 0.021, 12, 48]}
        />

        <meshBasicMaterial
          color={[3.3, 0.7, 0.12]}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
