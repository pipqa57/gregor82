"use client";

import {
  useEffect,
  useMemo,
  useRef
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import type { CrashState } from "@/shared/contracts";

const COUNT = 260;

function RocketModel() {
  const hull = useMemo(
    () => [
      new THREE.Vector2(0.24, -1.03),
      new THREE.Vector2(0.34, -0.96),
      new THREE.Vector2(0.43, -0.81),
      new THREE.Vector2(0.455, -0.63),
      new THREE.Vector2(0.455, 0.23),
      new THREE.Vector2(0.435, 0.51),
      new THREE.Vector2(0.385, 0.76),
      new THREE.Vector2(0.31, 0.97),
      new THREE.Vector2(0.205, 1.16),
      new THREE.Vector2(0.115, 1.31),
      new THREE.Vector2(0.045, 1.42),
      new THREE.Vector2(0, 1.47)
    ],
    []
  );

  const nozzle = useMemo(
    () => [
      new THREE.Vector2(0.19, -0.88),
      new THREE.Vector2(0.23, -0.98),
      new THREE.Vector2(0.31, -1.08),
      new THREE.Vector2(0.345, -1.19),
      new THREE.Vector2(0.29, -1.19),
      new THREE.Vector2(0.235, -1.08),
      new THREE.Vector2(0.17, -0.98),
      new THREE.Vector2(0.19, -0.88)
    ],
    []
  );

  const fin = useMemo(() => {
    const shape = new THREE.Shape();

    shape.moveTo(0.31, -0.18);

    shape.lineTo(0.52, -0.4);
    shape.lineTo(0.76, -1.03);
    shape.lineTo(0.7, -1.14);
    shape.lineTo(0.39, -0.95);
    shape.lineTo(0.31, -0.18);

    return shape;
  }, []);

  return (
    <group>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[hull, 80]} />

        <meshPhysicalMaterial
          color="#d6dfe9"
          metalness={0.77}
          roughness={0.25}
          clearcoat={0.45}
          clearcoatRoughness={0.19}
          envMapIntensity={1.45}
        />
      </mesh>

      {[-0.77, -0.57, 0.48, 0.73].map(y => {
        const radius =
          y > 0.65
            ? 0.397
            : y > 0.4
              ? 0.442
              : y < -0.7
                ? 0.44
                : 0.458;

        return (
          <mesh
            key={y}
            position={[0, y, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <torusGeometry
              args={[radius, 0.012, 10, 80]}
            />

            <meshPhysicalMaterial
              color="#576880"
              metalness={0.94}
              roughness={0.24}
            />
          </mesh>
        );
      })}

      <mesh castShadow>
        <latheGeometry args={[nozzle, 64]} />

        <meshPhysicalMaterial
          color="#48536a"
          metalness={0.94}
          roughness={0.29}
          side={THREE.DoubleSide}
        />
      </mesh>

      {[0, 1, 2, 3].map(index => (
        <group
          key={index}
          rotation={[0, index * Math.PI / 2, 0]}
        >
          <mesh
            position={[0, 0, -0.035]}
            castShadow
          >
            <extrudeGeometry
              args={[
                fin,
                {
                  depth: 0.07,
                  bevelEnabled: true,
                  bevelSegments: 3,
                  bevelSize: 0.018,
                  bevelThickness: 0.015
                }
              ]}
            />

            <meshPhysicalMaterial
              color="#c92c55"
              metalness={0.65}
              roughness={0.22}
              clearcoat={0.72}
            />
          </mesh>
        </group>
      ))}

      <group position={[0, 0.13, 0.427]}>
        <mesh>
          <torusGeometry
            args={[0.193, 0.041, 16, 48]}
          />

          <meshPhysicalMaterial
            color="#b8c5d7"
            metalness={0.96}
            roughness={0.17}
          />
        </mesh>

        <mesh position={[0, 0, 0.006]}>
          <circleGeometry args={[0.175, 48]} />

          <meshStandardMaterial
            color="#071729"
            emissive="#07355c"
            emissiveIntensity={0.8}
          />
        </mesh>

        <mesh
          position={[0, 0, 0.02]}
          scale={[1, 1, 0.36]}
        >
          <sphereGeometry args={[0.173, 40, 24]} />

          <meshPhysicalMaterial
            color="#61caff"
            roughness={0.055}
            transmission={0.55}
            thickness={0.2}
            ior={1.48}
            clearcoat={1}
            envMapIntensity={2}
          />
        </mesh>

        {Array.from({ length: 10 }, (_, i) => {
          const a = i / 10 * Math.PI * 2;

          return (
            <mesh
              key={i}
              position={[
                Math.cos(a) * 0.196,
                Math.sin(a) * 0.196,
                0.038
              ]}
            >
              <sphereGeometry args={[0.012, 10, 8]} />

              <meshStandardMaterial
                color="#65778f"
                metalness={0.97}
                roughness={0.18}
              />
            </mesh>
          );
        })}
      </group>

      {Array.from({ length: 6 }, (_, i) => (
        <mesh
          key={i}
          position={[0, -0.99 - i * 0.032, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry
            args={[0.235 + i * 0.018, 0.008, 8, 40]}
          />

          <meshStandardMaterial
            color="#735039"
            emissive="#da531a"
            emissiveIntensity={0.35}
            metalness={0.85}
            roughness={0.36}
          />
        </mesh>
      ))}
    </group>
  );
}

function Exhaust({ power }: { power: number }) {
  const ref = useRef<THREE.Points>(null!);

  const positions = useMemo(
    () => new Float32Array(COUNT * 3),
    []
  );

  const particles = useMemo(
    () => Array.from({ length: COUNT }, () => ({
      phase: Math.random(),
      speed: 0.7 + Math.random(),
      angle: Math.random() * Math.PI * 2,
      radius: Math.random() * 0.22
    })),
    []
  );

  const orange = useMemo(
    () => new THREE.Color("#ff6d27"),
    []
  );

  const blue = useMemo(
    () => new THREE.Color("#19cfff"),
    []
  );

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;

    for (let i = 0; i < COUNT; i++) {
      const p = particles[i];
      const age = (p.phase + time * p.speed * 1.8) % 1;
      const radius = p.radius * (1 - age * 0.65);

      positions[i * 3] = Math.cos(p.angle) * radius;
      positions[i * 3 + 1] =
        -1.18 - age * (0.6 + power);
      positions[i * 3 + 2] = Math.sin(p.angle) * radius;
    }

    ref.current.geometry.attributes.position.needsUpdate = true;

    const material = ref.current.material as THREE.PointsMaterial;

    material.color
      .copy(orange)
      .lerp(blue, Math.min(1, power / 2.5))
      .multiplyScalar(2.5);
  });

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>

      <pointsMaterial
        size={0.085}
        transparent
        opacity={0.8}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}

function Explosion() {
  const group = useRef<THREE.Group>(null!);
  const pieces = useRef<THREE.InstancedMesh>(null!);
  const flash = useRef<THREE.PointLight>(null!);
  const wave = useRef<THREE.Mesh>(null!);

  const age = useRef(0);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  const velocities = useMemo(
    () => Array.from({ length: 100 }, () => {
      const v = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5
      );

      return v.normalize().multiplyScalar(2 + Math.random() * 7);
    }),
    []
  );

  const uniforms = useMemo(
    () => ({ uAge: { value: 0 } }),
    []
  );

  useFrame((_, delta) => {
    age.current += delta;

    const t = age.current;
    const distance = (1 - Math.exp(-2.2 * t)) / 2.2;

    group.current.visible = t < 2.8;
    flash.current.intensity = 220 * Math.exp(-6 * t);

    wave.current.scale.setScalar(0.2 + t * 5);
    uniforms.uAge.value = t;

    velocities.forEach((v, i) => {
      dummy.position.copy(v).multiplyScalar(distance);

      dummy.position.y -= 0.6 * t * t;

      dummy.rotation.set(
        v.x * t,
        v.y * t,
        v.z * t
      );

      dummy.scale.setScalar(
        Math.max(0, 1 - t / 2.7)
      );

      dummy.updateMatrix();

      pieces.current.setMatrixAt(i, dummy.matrix);
    });

    pieces.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={group}>
      <pointLight
        ref={flash}
        color="#ffb05f"
        distance={15}
      />

      <instancedMesh
        ref={pieces}
        args={[undefined, undefined, 100]}
        frustumCulled={false}
      >
        <icosahedronGeometry args={[0.075, 0]} />

        <meshStandardMaterial
          color="#ff8540"
          emissive="#ff4e0e"
          emissiveIntensity={2}
          metalness={0.6}
        />
      </instancedMesh>

      <mesh ref={wave}>
        <planeGeometry args={[2, 2]} />

        <shaderMaterial
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          vertexShader={`
            varying vec2 vUv;

            void main() {
              vUv = uv;

              gl_Position =
                projectionMatrix *
                modelViewMatrix *
                vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            varying vec2 vUv;
            uniform float uAge;

            void main() {
              float d = length(vUv - vec2(0.5));

              float ring =
                1.0 - smoothstep(
                  0.0,
                  0.037,
                  abs(d - 0.42)
                );

              float opacity =
                ring * max(0.0, 1.0 - uAge);

              gl_FragColor = vec4(
                2.8,
                0.75,
                0.18,
                opacity
              );
            }
          `}
        />
      </mesh>
    </group>
  );
}

function Asteroids({ power }: { power: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  const rocks = useMemo(
    () => Array.from({ length: 44 }, () => ({
      x: (Math.random() - 0.5) * 22,
      y: (Math.random() - 0.5) * 15,
      z: -2 - Math.random() * 13,
      size: 0.04 + Math.random() * 0.19,
      speed: 0.5 + Math.random() * 1.5
    })),
    []
  );

  useFrame(({ clock }, delta) => {
    rocks.forEach((rock, index) => {
      rock.y -= delta * rock.speed * (0.35 + power * 2);

      if (rock.y < -8) rock.y = 8;

      dummy.position.set(rock.x, rock.y, rock.z);

      dummy.rotation.set(
        clock.elapsedTime * rock.speed,
        index,
        clock.elapsedTime * 0.3
      );

      dummy.scale.setScalar(rock.size);
      dummy.updateMatrix();

      ref.current.setMatrixAt(index, dummy.matrix);
    });

    ref.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, 44]}
      frustumCulled={false}
    >
      <dodecahedronGeometry args={[1, 0]} />

      <meshStandardMaterial
        color="#64738e"
        roughness={0.95}
        metalness={0.18}
      />
    </instancedMesh>
  );
}

export default function Rocket({
  crash
}: {
  crash: CrashState | null;
}) {
  const rocket = useRef<THREE.Group>(null!);

  const flying = crash?.phase === "FLYING";
  const boom = crash?.phase === "CRASHED";

  const power = flying
    ? Math.min(
        3,
        Math.log((crash?.multiplier ?? 100) / 100 + 1)
      )
    : 0.12;

  const cameraRef = useRef<THREE.Camera | null>(null);

  useEffect(() => {
    return () => {
      cameraRef.current?.position.set(0, 0, 9);
    };
  }, []);

  useFrame(({ clock, camera }) => {
    cameraRef.current = camera;

    const t = clock.elapsedTime;

    const shake = flying
      ? Math.max(0, power - 1.2) * 0.035
      : 0;

    camera.position.x = (Math.random() - 0.5) * shake;
    camera.position.y = (Math.random() - 0.5) * shake;

    if (rocket.current) {
      rocket.current.position.y =
        Math.sin(t * 2) * 0.09;

      rocket.current.rotation.z =
        -0.45 + Math.sin(t * 1.8) * 0.035;

      rocket.current.rotation.y =
        Math.sin(t * 0.8) * 0.25;
    }
  });

  return (
    <>
      <Asteroids power={power} />

      <group position={[0, -0.25, 0]}>
        {boom ? (
          <Explosion key={crash?.roundId} />
        ) : (
          <group ref={rocket}>
            <RocketModel />
            <Exhaust power={power} />

            <pointLight
              position={[0, -1.25, 0]}
              intensity={3 + power * 6}
              color={power > 1.4 ? "#2ccfff" : "#ff7033"}
            />
          </group>
        )}
      </group>
    </>
  );
}
