# NEON ORBIT 2.0 — Physics & Visual Overhaul

Переходим ко второй итерации разработки. Теперь приоритет — не количество функций, а **качество физической симуляции, процедурных материалов, анимаций и согласованность игрового процесса с сервером**.

Предыдущую версию будем использовать как основу. Ниже приведены новые файлы, замены и изменения существующих модулей.

Сразу обозначу границу: я не могу непосредственно запустить браузер, отрендерить кадры или выполнить сборку в этом чате. Поэтому не буду утверждать, что добился идеальной картинки или успешно прошёл E2E-тесты без фактического запуска. Для проверки добавим воспроизводимые сценарии, автоматизированные тесты и команды сборки.

---

# 1. Агент 1 — Новая архитектура

## Изменения относительно первой версии

| Подсистема | Версия 1.0 | Версия 2.0 |
|---|---|---|
| Dice | Интерполяция вращения | Rigid-body физика Cannon-es |
| Рулетка | Формульная траектория | Физическая симуляция шарика |
| Дерево | Однотонный материал | Процедурная древесная текстура |
| Металл | Базовый StandardMaterial | PhysicalMaterial с отражениями |
| Mines | Появление модели бомбы | Волна раскрытия, частицы, вспышка |
| Ставки рулетки | Одна зона | Множество позиций за вращение |
| Результаты | Мгновенное отображение | Отложенная презентация |
| Проверка UI | Отсутствует | Playwright E2E |
| SQLite | db push | Версионируемая SQL-миграция |
| Проверка качества | Unit-тесты | Unit + E2E + сборка |
| Освещение | Несколько источников | Процедурное студийное окружение |

## Новые зависимости

Для физики используем **Cannon-es**, поскольку он не требует загрузки внешнего WASM-файла и позволяет предварительно рассчитывать физическую симуляцию.

Для воспроизводимых браузерных тестов — Playwright.

```bash
npm install cannon-es@0.20.0
npm install -D @playwright/test@1.51.1
```

## Обновлённое дерево

```text
neon-orbit/
├── app/
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
│
├── client/
│   ├── Casino.tsx
│   ├── audio.ts
│   ├── store.ts
│   └── presentation.ts
│
├── components/
│   ├── Scene.tsx
│   ├── FairModal.tsx
│   ├── RouletteTable.tsx
│   └── StudioLighting.tsx
│
├── scenes/
│   ├── Rocket.tsx
│   ├── Dice.tsx
│   ├── Roulette.tsx
│   ├── Mines.tsx
│   │
│   ├── effects/
│   │   └── ParticleBurst.tsx
│   │
│   ├── materials/
│   │   └── wood.ts
│   │
│   └── physics/
│       ├── trajectory.ts
│       ├── dicePhysics.ts
│       └── roulettePhysics.ts
│
├── server/
│   ├── index.ts
│   ├── database.ts
│   ├── games.ts
│   └── crash.ts
│
├── shared/
│   ├── contracts.ts
│   ├── fair.ts
│   └── roulette.ts
│
├── prisma/
│   ├── schema.prisma
│   └── migrations/
│       ├── migration_lock.toml
│       └── 20260101000000_initial/
│           └── migration.sql
│
├── tests/
│   ├── fair.test.ts
│   ├── roulette.test.ts
│   ├── physics.test.ts
│   └── e2e/
│       └── casino.spec.ts
│
├── playwright.config.ts
├── vitest.config.ts
├── package.json
└── README.md
```

---

# 2. Агент 3 — Настоящая физика 3D-кубика

## Проблема

Для игры с серверным Provably Fair нельзя разрешать браузеру самостоятельно определять выигрыш через физический движок.

Иначе пользователь сможет изменить локальную симуляцию и отправить желаемый результат.

При этом принудительное доворачивание кубика в последний момент выглядит неестественно.

## Решение

Используем следующую последовательность:

```text
Сервер определяет грань
          ↓
Клиент моделирует физический бросок
          ↓
Rigid Body сталкивается с полом и стенками
          ↓
Кубик естественно останавливается
          ↓
Определяется физически верхняя сторона
          ↓
Нумерация граней ориентируется до показа броска
          ↓
Воспроизводится рассчитанная физическая траектория
```

Таким образом:

- Координаты не генерируются синусоидой.
- Удары о пол рассчитываются физическим движком.
- Вращение определяется угловой скоростью.
- Не происходит доворачивания после остановки.
- Выигрыш по-прежнему определяется сервером.

Важно: это физическая симуляция с согласованной заранее ориентацией маркировки, а не независимый источник случайного игрового результата.

---

## Файл: `scenes/physics/trajectory.ts`

Универсальный проигрыватель траекторий с интерполяцией между физическими кадрами.

```ts
import * as THREE from "three";
import * as CANNON from "cannon-es";

export interface PhysicsFrame {
  position: [number, number, number];
  quaternion: [number, number, number, number];
}

export interface Trajectory {
  frames: PhysicsFrame[];
  step: number;
  duration: number;
}

export function captureFrame(
  body: CANNON.Body
): PhysicsFrame {
  return {
    position: [
      body.position.x,
      body.position.y,
      body.position.z
    ],

    quaternion: [
      body.quaternion.x,
      body.quaternion.y,
      body.quaternion.z,
      body.quaternion.w
    ]
  };
}

export class TrajectoryPlayer {
  private readonly fromPosition = new THREE.Vector3();
  private readonly toPosition = new THREE.Vector3();

  private readonly fromRotation = new THREE.Quaternion();
  private readonly toRotation = new THREE.Quaternion();

  constructor(
    readonly trajectory: Trajectory
  ) {}

  apply(
    object: THREE.Object3D,
    time: number
  ): boolean {
    const { frames, step, duration } = this.trajectory;

    if (!frames.length) return true;

    const frame = Math.max(0, time / step);

    const index = Math.min(
      frames.length - 1,
      Math.floor(frame)
    );

    const next = Math.min(
      frames.length - 1,
      index + 1
    );

    const alpha = Math.min(
      1,
      Math.max(0, frame - index)
    );

    const a = frames[index];
    const b = frames[next];

    this.fromPosition.fromArray(a.position);
    this.toPosition.fromArray(b.position);

    this.fromRotation.fromArray(a.quaternion);
    this.toRotation.fromArray(b.quaternion);

    object.position.lerpVectors(
      this.fromPosition,
      this.toPosition,
      alpha
    );

    object.quaternion.slerpQuaternions(
      this.fromRotation,
      this.toRotation,
      alpha
    );

    return time >= duration;
  }
}
```

---

## Файл: `scenes/physics/dicePhysics.ts`

```ts
import * as CANNON from "cannon-es";
import * as THREE from "three";

import {
  captureFrame,
  type Trajectory
} from "./trajectory";

export interface DiceSimulation extends Trajectory {
  markingRotation: THREE.Quaternion;
  impacts: number[];
}

const STEP = 1 / 120;

const NORMALS: Record<
  number,
  [number, number, number]
> = {
  1: [0, 0, 1],
  2: [0, 1, 0],
  3: [1, 0, 0],
  4: [-1, 0, 0],
  5: [0, -1, 0],
  6: [0, 0, -1]
};

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function createWorld() {
  const world = new CANNON.World({
    gravity: new CANNON.Vec3(0, -18, 0),
    allowSleep: true
  });

  world.solver.iterations = 24;

  world.defaultContactMaterial.friction = 0.48;
  world.defaultContactMaterial.restitution = 0.36;

  const floor = new CANNON.Body({
    mass: 0,
    shape: new CANNON.Plane()
  });

  floor.quaternion.setFromEuler(
    -Math.PI / 2,
    0,
    0
  );

  floor.position.y = -1.2;

  world.addBody(floor);

  function wall(
    x: number,
    z: number,
    hx: number,
    hz: number
  ) {
    const body = new CANNON.Body({
      mass: 0,
      shape: new CANNON.Box(
        new CANNON.Vec3(hx, 3, hz)
      ),
      position: new CANNON.Vec3(x, 0, z)
    });

    world.addBody(body);
  }

  wall(-3.2, 0, 0.15, 3.2);
  wall(3.2, 0, 0.15, 3.2);

  wall(0, -2.2, 3.2, 0.15);
  wall(0, 2.2, 3.2, 0.15);

  return world;
}

function getUpperNormal(body: CANNON.Body) {
  const orientation = new THREE.Quaternion(
    body.quaternion.x,
    body.quaternion.y,
    body.quaternion.z,
    body.quaternion.w
  );

  let best = -Infinity;

  const upper = new THREE.Vector3();

  for (const normal of Object.values(NORMALS)) {
    const local = new THREE.Vector3(...normal);

    const world = local
      .clone()
      .applyQuaternion(orientation);

    if (world.y > best) {
      best = world.y;
      upper.copy(local);
    }
  }

  return {
    normal: upper,
    alignment: best
  };
}

function markingQuaternion(
  result: number,
  upper: THREE.Vector3
) {
  const requested = new THREE.Vector3(
    ...NORMALS[result]
  );

  const dot = requested.dot(upper);

  if (dot < -0.999) {
    const axis = Math.abs(requested.x) < 0.5
      ? new THREE.Vector3(1, 0, 0)
      : new THREE.Vector3(0, 1, 0);

    return new THREE.Quaternion().setFromAxisAngle(
      axis,
      Math.PI
    );
  }

  return new THREE.Quaternion().setFromUnitVectors(
    requested,
    upper
  );
}

export function simulateDice(
  result: number
): DiceSimulation {
  if (!Number.isInteger(result) || result < 1 || result > 6) {
    throw new Error("Недопустимая грань");
  }

  for (let attempt = 0; attempt < 16; attempt++) {
    const world = createWorld();

    const half = 0.68;

    const body = new CANNON.Body({
      mass: 0.2,

      shape: new CANNON.Box(
        new CANNON.Vec3(half, half, half)
      ),

      position: new CANNON.Vec3(
        rand(-1.5, -0.8),
        rand(1.5, 2.25),
        rand(-0.5, 0.5)
      ),

      linearDamping: 0.17,
      angularDamping: 0.24,

      allowSleep: true,
      sleepSpeedLimit: 0.12,
      sleepTimeLimit: 0.38
    });

    body.quaternion.setFromEuler(
      rand(0, Math.PI),
      rand(0, Math.PI),
      rand(0, Math.PI)
    );

    body.velocity.set(
      rand(2.5, 5.5),
      rand(0.4, 2.4),
      rand(-1.5, 1.5)
    );

    body.angularVelocity.set(
      rand(7, 18),
      rand(-15, 15),
      rand(7, 19)
    );

    world.addBody(body);

    const frames = [captureFrame(body)];
    const impacts: number[] = [];

    const maxFrames = 120 * 6;

    let previousY = body.velocity.y;

    for (let i = 0; i < maxFrames; i++) {
      world.step(STEP);

      frames.push(captureFrame(body));

      if (
        previousY < -1 &&
        body.velocity.y - previousY > 1.2
      ) {
        impacts.push((i + 1) * STEP);
      }

      previousY = body.velocity.y;

      if (body.sleepState === CANNON.Body.SLEEPING) {
        break;
      }
    }

    const upper = getUpperNormal(body);

    const stable =
      upper.alignment > 0.998 &&
      body.velocity.length() < 0.15 &&
      body.angularVelocity.length() < 0.15;

    if (!stable) continue;

    return {
      frames,
      step: STEP,
      duration: (frames.length - 1) * STEP,

      markingRotation: markingQuaternion(
        result,
        upper.normal
      ),

      impacts
    };
  }

  throw new Error(
    "Не удалось получить устойчивое положение кубика"
  );
}
```

---

## Файл: `scenes/Dice.tsx` — полная замена

Модель теперь имеет:

- Скруглённый корпус.
- Физически разделённые грани.
- Объёмные точки.
- Лакированный материал.
- Игровую поверхность.
- Металлическую окантовку.
- Движение камеры после остановки.
- Звуковые удары, синхронизированные с физикой.

```tsx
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
```

---

# 3. Агент 3 — Процедурное дерево премиальной рулетки

В первой версии деревянная поверхность действительно была обычным коричневым материалом.

Теперь генерируем:

- Годовые кольца.
- Мелкие волокна.
- Неоднородность древесной структуры.
- Изменения шероховатости.
- Bump-карту.
- Лакированное покрытие.

Генерация выполняется через локальный Canvas, без JPEG, PNG и внешних HDRI.

## Файл: `scenes/materials/wood.ts`

```ts
import * as THREE from "three";

export interface WoodTextures {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  dispose: () => void;
}

function fract(value: number) {
  return value - Math.floor(value);
}

function random2(x: number, y: number) {
  return fract(
    Math.sin(x * 127.1 + y * 311.7) *
    43758.5453123
  );
}

function smooth(value: number) {
  return value * value * (3 - 2 * value);
}

function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);

  const fx = smooth(x - ix);
  const fy = smooth(y - iy);

  const a = random2(ix, iy);
  const b = random2(ix + 1, iy);
  const c = random2(ix, iy + 1);
  const d = random2(ix + 1, iy + 1);

  const top = a + (b - a) * fx;
  const bottom = c + (d - c) * fx;

  return top + (bottom - top) * fy;
}

function fbm(x: number, y: number) {
  let value = 0;
  let amplitude = 0.5;

  for (let i = 0; i < 4; i++) {
    value += amplitude * noise(x, y);

    x *= 2.03;
    y *= 2.03;

    amplitude *= 0.5;
  }

  return value;
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas 2D недоступен");
  }

  return {
    canvas,
    context,
    image: context.createImageData(width, height)
  };
}

function texture(canvas: HTMLCanvasElement) {
  const result = new THREE.CanvasTexture(canvas);

  result.wrapS = THREE.RepeatWrapping;
  result.wrapT = THREE.RepeatWrapping;

  result.anisotropy = 8;

  result.minFilter = THREE.LinearMipmapLinearFilter;
  result.magFilter = THREE.LinearFilter;

  return result;
}

export function createWoodTextures(
  width = 1024,
  height = 256
): WoodTextures {
  const colorCanvas = makeCanvas(width, height);
  const bumpCanvas = makeCanvas(width, height);
  const roughnessCanvas = makeCanvas(width, height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const v = y / height;

      const angle = u * Math.PI * 2;

      const periodicX = Math.cos(angle);
      const periodicY = Math.sin(angle);

      const distortion = fbm(
        periodicX * 2.1 + v * 3,
        periodicY * 2.1 + v * 5
      );

      const rings = Math.sin(
        v * 120 +
        distortion * 8 +
        Math.sin(angle * 3) * 2.1
      );

      const fibers = noise(
        periodicX * 12 + v * 145,
        periodicY * 12 + v * 390
      );

      const fine = noise(
        periodicX * 60 + v * 950,
        periodicY * 60 + v * 720
      );

      const grain =
        rings * 0.19 +
        fibers * 0.29 +
        fine * 0.08 +
        distortion * 0.4;

      const depth = THREE.MathUtils.clamp(
        grain,
        0,
        1
      );

      const i = (y * width + x) * 4;

      const color = colorCanvas.image.data;

      color[i] = 44 + depth * 100;
      color[i + 1] = 16 + depth * 55;
      color[i + 2] = 10 + depth * 26;
      color[i + 3] = 255;

      const bump = bumpCanvas.image.data;

      const elevation =
        100 +
        rings * 14 +
        fibers * 30 +
        fine * 15;

      bump[i] = elevation;
      bump[i + 1] = elevation;
      bump[i + 2] = elevation;
      bump[i + 3] = 255;

      const roughness = roughnessCanvas.image.data;

      const rough = 145 + fibers * 55;

      roughness[i] = rough;
      roughness[i + 1] = rough;
      roughness[i + 2] = rough;
      roughness[i + 3] = 255;
    }
  }

  colorCanvas.context.putImageData(
    colorCanvas.image,
    0,
    0
  );

  bumpCanvas.context.putImageData(
    bumpCanvas.image,
    0,
    0
  );

  roughnessCanvas.context.putImageData(
    roughnessCanvas.image,
    0,
    0
  );

  const color = texture(colorCanvas.canvas);
  const bump = texture(bumpCanvas.canvas);
  const roughness = texture(roughnessCanvas.canvas);

  color.colorSpace = THREE.SRGBColorSpace;

  return {
    color,
    bump,
    roughness,

    dispose() {
      color.dispose();
      bump.dispose();
      roughness.dispose();
    }
  };
}
```

---

# 4. Агент 3 — Студийное освещение и отражения

Без окружения металлические материалы Three.js выглядят плоскими, даже если `metalness` установлен в единицу.

Используем процедурную HDR-среду из световых панелей через Drei.

## Файл: `components/StudioLighting.tsx`

```tsx
"use client";

import {
  Environment,
  Lightformer
} from "@react-three/drei";

export default function StudioLighting() {
  return (
    <>
      <Environment
        resolution={256}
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
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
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
```

В `components/Scene.tsx` добавить:

```tsx
import StudioLighting from "./StudioLighting";
```

Включить тени:

```tsx
<Canvas
  shadows
  camera={{
    position: [0, 0, 9],
    fov: 40,
    near: 0.1,
    far: 160
  }}
  dpr={[1, 1.65]}
  gl={{
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  }}
>
```

Удалить старый набор `ambientLight`, `directionalLight`, `pointLight` из общего контейнера и добавить внутрь `Suspense`:

```tsx
<StudioLighting />
```

---

# 5. Агент 3 — Физическая европейская рулетка

Самая сложная часть проекта.

## Конструкция

```text
                  Шарик
                    ●
          ╭──────────────────────╮
          │ Внешний трек         │
          │  ◇   ◇   ◇   ◇      │ ← Дефлекторы
          │ ╭──────────────────╮ │
          │ │ 37 перегородок   │ │
          │ │                  │ │
          │ │    Туррет        │ │
          │ ╰──────────────────╯ │
          ╰──────────────────────╯
```

### Физическая модель

- Динамическая сфера.
- Гравитация.
- Круговое внешнее ограничение.
- Поверхность с трением.
- Радиальная составляющая силы наклонной дорожки.
- Физические дефлекторы.
- Физические перегородки карманов.
- Затухание вращения.
- Проверка финальной устойчивости.

Физика моделируется в системе координат колеса. Визуально вся система дополнительно вращается. Это позволяет рассчитывать контакты с постоянной геометрией карманов.

Для согласования с заранее определённым серверным числом применяется циклическое смещение всей физической траектории на целое количество секторов. Благодаря 37-кратной симметрии карманов и соответствующему смещению дефлекторов траектория остаётся согласованной с геометрией.

## Файл: `scenes/physics/roulettePhysics.ts`

```ts
import * as CANNON from "cannon-es";

import { WHEEL } from "@/shared/fair";

import {
  captureFrame,
  type Trajectory
} from "./trajectory";

const TAU = Math.PI * 2;
const SECTOR = TAU / 37;

const DT = 1 / 120;

export const BALL_RADIUS = 0.064;

export const ROULETTE = {
  outerRadius: 2.55,
  innerRadius: 1.32,
  dividerEnd: 1.91,
  pocketRadius: 1.65,
  deflectorRadius: 2.15
};

export interface RouletteSimulation extends Trajectory {
  offset: number;
  finalSector: number;
  duration: number;
  impacts: number[];
}

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function mod(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor;
}

function addBox(
  world: CANNON.World,
  angle: number,
  radius: number,
  height: number,
  halfX: number,
  halfY: number,
  halfZ: number,
  additionalRotation = 0
) {
  const body = new CANNON.Body({
    mass: 0,

    shape: new CANNON.Box(
      new CANNON.Vec3(
        halfX,
        halfY,
        halfZ
      )
    ),

    position: new CANNON.Vec3(
      Math.cos(angle) * radius,
      height,
      -Math.sin(angle) * radius
    )
  });

  body.quaternion.setFromEuler(
    0,
    angle + additionalRotation,
    0
  );

  world.addBody(body);
}

function buildWorld() {
  const world = new CANNON.World({
    gravity: new CANNON.Vec3(0, -15, 0),
    allowSleep: true
  });

  world.solver.iterations = 18;

  world.defaultContactMaterial.friction = 0.16;
  world.defaultContactMaterial.restitution = 0.33;

  const floor = new CANNON.Body({
    mass: 0,
    shape: new CANNON.Plane()
  });

  floor.quaternion.setFromEuler(
    -Math.PI / 2,
    0,
    0
  );

  world.addBody(floor);

  for (let i = 0; i < 96; i++) {
    const angle = i / 96 * TAU;

    addBox(
      world,
      angle,
      ROULETTE.outerRadius + 0.035,
      0.12,
      0.035,
      0.15,
      0.092
    );

    addBox(
      world,
      angle,
      ROULETTE.innerRadius - 0.035,
      0.10,
      0.035,
      0.12,
      0.05
    );
  }

  const halfLength =
    (ROULETTE.dividerEnd - ROULETTE.innerRadius) / 2;

  for (let i = 0; i < 37; i++) {
    const angle =
      Math.PI / 2 +
      i * SECTOR +
      SECTOR / 2;

    addBox(
      world,
      angle,
      ROULETTE.innerRadius + halfLength,
      0.045,
      halfLength,
      0.045,
      0.012
    );
  }

  for (let i = 0; i < 12; i++) {
    const angle = i / 12 * TAU;

    addBox(
      world,
      angle,
      ROULETTE.deflectorRadius,
      0.038,
      0.055,
      0.038,
      0.055,
      Math.PI / 4
    );
  }

  return world;
}

export function simulateRoulette(
  serverNumber: number
): RouletteSimulation {
  const targetIndex = WHEEL.findIndex(
    n => n === serverNumber
  );

  if (targetIndex === -1) {
    throw new Error("Неизвестный сектор рулетки");
  }

  for (let attempt = 0; attempt < 12; attempt++) {
    const world = buildWorld();

    const startAngle = rand(0, TAU);
    const speed = rand(6.0, 7.5);

    const ball = new CANNON.Body({
      mass: 0.017,

      shape: new CANNON.Sphere(BALL_RADIUS),

      position: new CANNON.Vec3(
        Math.cos(startAngle) * 2.43,
        BALL_RADIUS + 0.008,
        -Math.sin(startAngle) * 2.43
      ),

      linearDamping: 0.12,
      angularDamping: 0.22,

      allowSleep: true,
      sleepSpeedLimit: 0.065,
      sleepTimeLimit: 0.4
    });

    ball.velocity.set(
      Math.sin(startAngle) * speed,
      0,
      Math.cos(startAngle) * speed
    );

    ball.angularVelocity.set(
      ball.velocity.z / BALL_RADIUS,
      0,
      -ball.velocity.x / BALL_RADIUS
    );

    world.addBody(ball);

    const frames = [captureFrame(ball)];
    const impacts: number[] = [];

    let previousVX = ball.velocity.x;
    let previousVZ = ball.velocity.z;

    for (let i = 0; i < 120 * 12; i++) {
      const x = ball.position.x;
      const z = ball.position.z;

      const radius = Math.hypot(x, z);

      const radialX = x / Math.max(0.001, radius);
      const radialZ = z / Math.max(0.001, radius);

      const inwardAcceleration =
        radius > ROULETTE.dividerEnd
          ? 5.5
          : 0.85;

      ball.force.x -=
        radialX * inwardAcceleration * ball.mass;

      ball.force.z -=
        radialZ * inwardAcceleration * ball.mass;

      if (radius < ROULETTE.dividerEnd) {
        ball.linearDamping = 0.86;
        ball.angularDamping = 0.88;
      }

      world.step(DT);

      frames.push(captureFrame(ball));

      const change = Math.hypot(
        previousVX - ball.velocity.x,
        previousVZ - ball.velocity.z
      );

      if (change > 0.75) {
        impacts.push((i + 1) * DT);
      }

      previousVX = ball.velocity.x;
      previousVZ = ball.velocity.z;

      if (
        ball.sleepState === CANNON.Body.SLEEPING &&
        radius < ROULETTE.dividerEnd
      ) {
        break;
      }
    }

    const finalRadius = Math.hypot(
      ball.position.x,
      ball.position.z
    );

    const angle = Math.atan2(
      -ball.position.z,
      ball.position.x
    );

    const physicalIndex = mod(
      Math.round(
        (angle - Math.PI / 2) / SECTOR
      ),
      37
    );

    const valid =
      finalRadius > ROULETTE.innerRadius &&
      finalRadius < ROULETTE.dividerEnd - BALL_RADIUS &&
      ball.velocity.length() < 0.18 &&
      ball.position.y < BALL_RADIUS + 0.1;

    if (!valid) continue;

    const offset =
      (targetIndex - physicalIndex) * SECTOR;

    return {
      frames,
      step: DT,
      duration: (frames.length - 1) * DT,
      offset,
      finalSector: targetIndex,
      impacts
    };
  }

  throw new Error(
    "Шарик не достиг устойчивого положения"
  );
}
```

В отличие от первой версии здесь положение шарика рассчитывается столкновениями. Однако наклон дорожки представляется радиальной силой, а не треугольным коллайдером точного профиля чаши. Это физически основанная игровая модель, но не инженерная симуляция реального механизма во всех деталях.

---

## Файл: `scenes/Roulette.tsx` — полная замена

```tsx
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
```

---

# 6. Агент 3 — Mines: взрывы и последовательное раскрытие

Теперь вместо единственной бомбы в центре реализуем систему эффектов, которая будет воспроизводиться непосредственно на конкретной клетке.

## Файл: `scenes/effects/ParticleBurst.tsx`

```tsx
"use client";

import {
  useMemo,
  useRef
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

interface Props {
  position: [number, number, number];
  color?: string;
  count?: number;
  duration?: number;
  delay?: number;
}

export default function ParticleBurst({
  position,
  color = "#ff7142",
  count = 120,
  duration = 1.4,
  delay = 0
}: Props) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const light = useRef<THREE.PointLight>(null!);
  const ring = useRef<THREE.Mesh>(null!);

  const age = useRef(0);

  const dummy = useMemo(
    () => new THREE.Object3D(),
    []
  );

  const particles = useMemo(
    () => Array.from(
      { length: count },
      () => {
        const direction = new THREE.Vector3(
          Math.random() - 0.5,
          Math.random() - 0.5,
          Math.random() * 0.85
        );

        direction.normalize();

        return {
          velocity: direction.multiplyScalar(
            1.2 + Math.random() * 4
          ),

          size: 0.018 + Math.random() * 0.043,

          spin: new THREE.Vector3(
            Math.random() * 13,
            Math.random() * 13,
            Math.random() * 13
          ),

          lifetime: 0.55 + Math.random() * 0.45
        };
      }
    ),
    [count]
  );

  useFrame((_, delta) => {
    age.current += delta;

    const time = age.current - delay;

    const active = time >= 0 && time <= duration;

    mesh.current.visible = active;
    ring.current.visible = active;

    if (!active) {
      light.current.intensity = 0;
      return;
    }

    const progress = time / duration;

    light.current.intensity =
      45 * Math.exp(-time * 9);

    ring.current.scale.setScalar(
      0.1 + time * 2.35
    );

    const ringMaterial =
      ring.current.material as THREE.MeshBasicMaterial;

    ringMaterial.opacity = Math.max(
      0,
      (1 - time * 1.8) * 0.9
    );

    const decay = 2.5;

    const distance =
      (1 - Math.exp(-decay * time)) / decay;

    particles.forEach((particle, index) => {
      const life = Math.max(
        0,
        1 - progress / particle.lifetime
      );

      dummy.position
        .copy(particle.velocity)
        .multiplyScalar(distance);

      dummy.position.y -= time * time * 0.85;

      dummy.rotation.set(
        particle.spin.x * time,
        particle.spin.y * time,
        particle.spin.z * time
      );

      dummy.scale.setScalar(
        particle.size * life
      );

      dummy.updateMatrix();

      mesh.current.setMatrixAt(
        index,
        dummy.matrix
      );
    });

    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group position={position}>
      <pointLight
        ref={light}
        color={color}
        distance={4}
        intensity={0}
      />

      <instancedMesh
        ref={mesh}
        args={[undefined, undefined, count]}
        frustumCulled={false}
        visible={false}
      >
        <icosahedronGeometry args={[1, 0]} />

        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={2.8}
          roughness={0.36}
          metalness={0.25}
          toneMapped={false}
        />
      </instancedMesh>

      <mesh ref={ring} visible={false}>
        <ringGeometry args={[0.85, 1, 72]} />

        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.7}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
```

## Изменения серверного состояния Mines

В `shared/contracts.ts` расширить `BetView`:

```ts
export interface MineResult {
  positions: number[];
  opened: number[];
  explodedCell: number | null;
}

export interface BetView {
  id: string;
  roundId: string;
  game: Game;
  amount: number;
  payout: number;
  multiplier: number;
  status: string;
  outcome: number | null;

  mineResult?: MineResult;
}
```

В `server/database.ts` заменить `MineData`:

```ts
export interface MineData {
  mines: number;
  positions: number[];
  opened: number[];
  explodedCell?: number | null;
}
```

В функции `view()` перед `return`:

```ts
const finishedMine =
  bet.round.game === "MINES" &&
  bet.round.status === "FINISHED";

const mineData: MineData | null = finishedMine
  ? JSON.parse(bet.round.data)
  : null;
```

В возвращаемый объект добавить:

```ts
...(mineData
  ? {
      mineResult: {
        positions: mineData.positions,
        opened: mineData.opened,
        explodedCell: mineData.explodedCell ?? null
      }
    }
  : {}),
```

В `server/games.ts` после определения `exploded`:

```ts
if (exploded) {
  data.explodedCell = action.cell;
}
```

Позиции остальных мин передаются клиенту только после завершения партии.

---

## Файл: `scenes/Mines.tsx` — полная замена

```tsx
"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import * as THREE from "three";

import { useFrame } from "@react-three/fiber";

import { RoundedBox } from "@react-three/drei";

import ParticleBurst from "./effects/ParticleBurst";

import { audio } from "@/client/audio";

import type {
  MineView,
  BetView
} from "@/shared/contracts";

function coords(
  index: number
): [number, number, number] {
  return [
    (index % 5 - 2) * 1.02,
    (2 - Math.floor(index / 5)) * 1.02,
    0
  ];
}

function Gem() {
  return (
    <group>
      <mesh rotation={[0, Math.PI / 4, 0]}>
        <octahedronGeometry args={[0.315, 0]} />

        <meshPhysicalMaterial
          color="#31ffc5"
          emissive="#00c68d"
          emissiveIntensity={0.65}
          transmission={0.32}
          thickness={0.7}
          ior={1.6}
          roughness={0.075}
          metalness={0.08}
          clearcoat={1}
          flatShading
          envMapIntensity={1.8}
        />
      </mesh>

      <mesh scale={0.68}>
        <octahedronGeometry args={[0.315, 0]} />

        <meshStandardMaterial
          color="#92ffe8"
          emissive="#04fbb0"
          emissiveIntensity={1.3}
          flatShading
        />
      </mesh>
    </group>
  );
}

function Mine() {
  return (
    <group>
      <mesh castShadow>
        <sphereGeometry args={[0.255, 32, 24]} />

        <meshPhysicalMaterial
          color="#251729"
          metalness={0.82}
          roughness={0.24}
          clearcoat={0.55}
        />
      </mesh>

      {Array.from({ length: 8 }, (_, i) => {
        const a = i / 8 * Math.PI * 2;

        return (
          <mesh
            key={i}
            position={[
              Math.cos(a) * 0.245,
              Math.sin(a) * 0.245,
              0
            ]}
            rotation={[0, 0, a - Math.PI / 2]}
          >
            <coneGeometry args={[0.055, 0.15, 12]} />

            <meshPhysicalMaterial
              color="#667287"
              metalness={0.91}
              roughness={0.22}
            />
          </mesh>
        );
      })}

      <mesh position={[0, 0, 0.23]}>
        <sphereGeometry args={[0.07, 24, 16]} />

        <meshStandardMaterial
          color="#ff345e"
          emissive="#ff1744"
          emissiveIntensity={3}
          toneMapped={false}
        />
      </mesh>

      <mesh>
        <torusGeometry
          args={[0.26, 0.012, 12, 48]}
        />

        <meshStandardMaterial
          color="#d94458"
          emissive="#ff2946"
          emissiveIntensity={0.9}
        />
      </mesh>
    </group>
  );
}

interface TileProps {
  index: number;
  enabled: boolean;
  gem: boolean;
  bomb: boolean;
  delay: number;
  exploding: boolean;
  onOpen: () => void;
}

function Tile({
  index,
  enabled,
  gem,
  bomb,
  delay,
  exploding,
  onOpen
}: TileProps) {
  const group = useRef<THREE.Group>(null!);
  const content = useRef<THREE.Group>(null!);

  const age = useRef(0);

  const [hover, setHover] = useState(false);

  const [x, y] = coords(index);

  useEffect(() => {
    age.current = 0;
    content.current.scale.setScalar(0);
  }, [gem, bomb]);

  useFrame(({ clock }, delta) => {
    age.current += delta;

    const revealed =
      gem || (bomb && age.current >= delay);

    const target = revealed ? 1 : 0;

    const scale = THREE.MathUtils.damp(
      content.current.scale.x,
      target,
      16,
      delta
    );

    content.current.scale.setScalar(scale);

    content.current.position.z =
      0.25 +
      Math.sin(clock.elapsedTime * 3 + index) * 0.035;

    content.current.rotation.y +=
      delta * (gem ? 1.18 : 0.45);

    group.current.position.z = THREE.MathUtils.damp(
      group.current.position.z,
      hover && enabled ? 0.15 : 0,
      14,
      delta
    );
  });

  return (
    <group
      ref={group}
      position={[x, y, 0]}
      onPointerOver={event => {
        event.stopPropagation();
        setHover(true);
      }}
      onPointerOut={() => setHover(false)}
      onClick={event => {
        event.stopPropagation();

        if (enabled) {
          onOpen();
        }
      }}
    >
      <RoundedBox
        args={[0.91, 0.91, 0.22]}
        radius={0.095}
        smoothness={5}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color={
            gem
              ? "#104c40"
              : exploding
                ? "#6d1c35"
                : hover && enabled
                  ? "#3b608e"
                  : "#1a2e48"
          }
          emissive={gem ? "#00af76" : "#10223c"}
          emissiveIntensity={gem ? 0.22 : 0.08}
          metalness={0.53}
          roughness={0.27}
          clearcoat={0.55}
        />
      </RoundedBox>

      <RoundedBox
        args={[0.78, 0.78, 0.035]}
        radius={0.015}
        smoothness={3}
        position={[0, 0, 0.12]}
      >
        <meshStandardMaterial
          color={gem ? "#123e38" : "#203752"}
          metalness={0.36}
          roughness={0.41}
        />
      </RoundedBox>

      <group ref={content} scale={0}>
        {gem && <Gem />}
        {bomb && <Mine />}
      </group>

      {exploding && (
        <ParticleBurst
          position={[0, 0, 0.3]}
          color="#ff6b36"
          count={180}
          duration={1.45}
          delay={delay}
        />
      )}
    </group>
  );
}

interface Props {
  mine: MineView | null;
  result?: BetView;
  onCell: (cell: number) => void;
  onComplete?: () => void;
}

export default function Mines({
  mine,
  result,
  onCell,
  onComplete
}: Props) {
  const age = useRef(0);
  const complete = useRef(false);

  const data = !mine ? result?.mineResult : undefined;

  const exploded = data?.explodedCell ?? null;

  const delays = useMemo(() => {
    const map = new Map<number, number>();

    if (!data) return map;

    const origin = exploded ?? 12;

    const ox = origin % 5;
    const oy = Math.floor(origin / 5);

    const ordered = [...data.positions].sort((a, b) => {
      const da = Math.hypot(
        a % 5 - ox,
        Math.floor(a / 5) - oy
      );

      const db = Math.hypot(
        b % 5 - ox,
        Math.floor(b / 5) - oy
      );

      return da - db;
    });

    ordered.forEach((cell, i) => {
      map.set(
        cell,
        cell === exploded ? 0 : 0.18 + i * 0.075
      );
    });

    return map;
  }, [data, exploded]);

  useEffect(() => {
    age.current = 0;
    complete.current = false;

    if (exploded !== null) {
      audio.explosion();
    }
  }, [result?.id, exploded]);

  useFrame((_, delta) => {
    if (!data || complete.current) return;

    age.current += delta;

    const duration = Math.max(
      1.55,
      0.5 + data.positions.length * 0.075
    );

    if (age.current >= duration) {
      complete.current = true;
      onComplete?.();
    }
  });

  return (
    <group rotation={[-0.17, 0, 0]}>
      {Array.from({ length: 25 }, (_, index) => {
        const gem =
          mine?.opened.includes(index) ??
          data?.opened.includes(index) ??
          false;

        return (
          <Tile
            key={`${mine?.roundId ?? result?.roundId ?? "idle"}-${index}`}
            index={index}
            gem={gem}
            bomb={data?.positions.includes(index) ?? false}
            exploding={index === exploded}
            delay={delays.get(index) ?? 0}
            enabled={Boolean(mine) && !gem}
            onOpen={() => onCell(index)}
          />
        );
      })}
    </group>
  );
}
```

---

# 7. Агент 2 — Мультиставки рулетки

Теперь игрок может в одном вращении одновременно поставить:

| Позиция | Ставка |
|---|---:|
| Число 17 | 10 DEMO |
| Красное | 25 DEMO |
| Первая дюжина | 10 DEMO |
| Вторая колонка | 5 DEMO |
| Чётное | 20 DEMO |
| **Общая ставка** | **70 DEMO** |

Все позиции рассчитываются по одному результату колеса.

Если совпало несколько зон, выплаты суммируются.

---

## Файл: `shared/roulette.ts`

```ts
import type {
  RouletteChoice
} from "./contracts";

import {
  rouletteMultiplier,
  payout
} from "./fair";

import {
  MIN_BET,
  MAX_BET
} from "./contracts";

export interface RoulettePosition {
  choice: RouletteChoice;
  amount: number;
}

export interface RouletteSettlement {
  number: number;
  totalStake: number;
  totalPayout: number;
  effectiveMultiplier: number;

  positions: {
    choice: RouletteChoice;
    amount: number;
    multiplier: number;
    payout: number;
  }[];
}

export function choiceKey(
  choice: RouletteChoice
): string {
  return `${choice.kind}:${choice.value ?? ""}`;
}

export function validatePositions(
  positions: RoulettePosition[]
): number {
  if (!Array.isArray(positions)) {
    throw new Error("Ожидается массив ставок");
  }

  if (!positions.length || positions.length > 47) {
    throw new Error("Недопустимое количество позиций");
  }

  const keys = new Set<string>();

  let total = 0;

  for (const position of positions) {
    if (
      !Number.isSafeInteger(position.amount) ||
      position.amount < MIN_BET
    ) {
      throw new Error("Некорректная сумма позиции");
    }

    const key = choiceKey(position.choice);

    if (keys.has(key)) {
      throw new Error("Обнаружена повторяющаяся позиция");
    }

    keys.add(key);

    total += position.amount;

    if (total > MAX_BET) {
      throw new Error(
        "Общая сумма превышает лимит вращения"
      );
    }
  }

  return total;
}

export function settleRoulette(
  positions: RoulettePosition[],
  number: number
): RouletteSettlement {
  if (
    !Number.isInteger(number) ||
    number < 0 ||
    number > 36
  ) {
    throw new Error("Неверный результат рулетки");
  }

  const totalStake = validatePositions(positions);

  const details = positions.map(position => {
    const multiplier = rouletteMultiplier(
      position.choice,
      number
    );

    return {
      ...position,
      multiplier,
      payout: payout(position.amount, multiplier)
    };
  });

  const totalPayout = details.reduce(
    (sum, position) => sum + position.payout,
    0
  );

  return {
    number,
    totalStake,
    totalPayout,

    effectiveMultiplier: Math.floor(
      totalPayout * 100 / totalStake
    ),

    positions: details
  };
}

export function addChip(
  positions: RoulettePosition[],
  choice: RouletteChoice,
  amount: number
): RoulettePosition[] {
  const key = choiceKey(choice);

  const exists = positions.some(
    position => choiceKey(position.choice) === key
  );

  const updated = exists
    ? positions.map(position =>
        choiceKey(position.choice) === key
          ? {
              ...position,
              amount: position.amount + amount
            }
          : position
      )
    : [...positions, { choice, amount }];

  validatePositions(updated);

  return updated;
}
```

---

## Файл: `shared/contracts.ts`

Добавить type-only импорт:

```ts
import type {
  RoulettePosition
} from "./roulette";
```

Заменить ветку `roulette` внутри `Action`:

```ts
{
  type: "roulette";
  nonce: number;
  positions: RoulettePosition[];
}
```

Теперь клиент вообще не отправляет общую стоимость вращения — сервер рассчитывает её самостоятельно.

---

## Файл: `server/games.ts`

Добавить импорты:

```ts
import {
  settleRoulette,
  validatePositions
} from "../shared/roulette";
```

В `actionSchema` заменить ветку рулетки:

```ts
z.object({
  type: z.literal("roulette"),

  nonce,

  positions: z.array(
    z.object({
      choice,
      amount
    }).strict()
  ).min(1).max(47)
}).strict(),
```

В `personalGame()` заменить участок от определения `const game: Game` до вызова обновления `rotated`:

```ts
const game: Game =
  action.type === "roulette"
    ? "ROULETTE"
    : action.type === "dice"
      ? "DICE"
      : "MINES";

let outcome: number | null = null;
let multi = 0;

let data: object = {};

const amount =
  action.type === "roulette"
    ? validatePositions(action.positions)
    : action.amount;

let calculatedPayout = 0;

if (action.type === "roulette") {
  outcome = rouletteNumber(seed);

  const calculation = settleRoulette(
    action.positions,
    outcome
  );

  multi = calculation.effectiveMultiplier;

  calculatedPayout = calculation.totalPayout;

  data = {
    settlement: calculation
  };
}

if (action.type === "dice") {
  outcome = diceNumber(seed);

  multi = outcome === action.face ? 594 : 0;

  calculatedPayout = payout(
    amount,
    multi
  );
}

if (action.type === "mines") {
  data = {
    mines: action.mines,
    positions: minePositions(seed, action.mines),
    opened: [],
    explodedCell: null
  };
}

const instant = action.type !== "mines";

const round = await tx.gameRound.create({
  data: {
    game,
    ...seed,

    commitment: hash(seed.serverSeed),

    status: instant
      ? "FINISHED"
      : "ACTIVE",

    outcome,

    data: JSON.stringify(data),

    finishedAt: instant
      ? new Date()
      : null
  }
});

const bet = await createBet(
  tx,
  userId,
  round.id,
  amount,
  action
);

if (instant) {
  await settle(
    tx,
    bet,
    calculatedPayout,
    multi
  );
}
```

Последующий блок `rotated` остаётся без изменений.

### Почему нельзя вычислять общую выплату через округлённый коэффициент

Для нескольких позиций эффективный множитель может быть дробным.

Например:

```text
Общая ставка: 70
Общая выплата: 150

Коэффициент: 2.142857...
```

Если сначала округлить его до `2.14×`, игрок получит `149.80`, а не `150`.

Поэтому начисляется непосредственно сумма выплат по каждой позиции. Эффективный множитель используется только для отображения.

---

# 8. Агент 4 — Новый интерактивный стол рулетки

## Файл: `components/RouletteTable.tsx`

Полная замена:

```tsx
"use client";

import {
  useMemo,
  useState
} from "react";

import {
  Undo2,
  Trash2,
  CopyPlus
} from "lucide-react";

import {
  RED,
  rouletteMultiplier
} from "@/shared/fair";

import {
  addChip,
  choiceKey,
  validatePositions,
  type RoulettePosition
} from "@/shared/roulette";

import {
  credits,
  MAX_BET,
  type RouletteChoice
} from "@/shared/contracts";

import { audio } from "@/client/audio";

interface Props {
  balance: number;
  disabled: boolean;

  onSpin: (
    positions: RoulettePosition[]
  ) => Promise<boolean>;
}

const chips = [
  100,
  500,
  1000,
  2500,
  10000,
  50000
];

export default function RouletteTable({
  balance,
  disabled,
  onSpin
}: Props) {
  const [chip, setChip] = useState(1000);

  const [positions, setPositions] = useState<
    RoulettePosition[]
  >([]);

  const [undo, setUndo] = useState<
    RoulettePosition[][]
  >([]);

  const [hover, setHover] = useState<
    RouletteChoice | null
  >(null);

  const [error, setError] = useState("");

  const total = useMemo(
    () => positions.reduce(
      (sum, item) => sum + item.amount,
      0
    ),
    [positions]
  );

  function commit(next: RoulettePosition[]) {
    if (disabled) return;

    if (next.length) {
      validatePositions(next);
    }

    const cost = next.reduce(
      (sum, item) => sum + item.amount,
      0
    );

    if (cost > balance) {
      throw new Error("Недостаточно демо-кредитов");
    }

    setUndo(history => [
      ...history.slice(-99),
      positions
    ]);

    setPositions(next);
    setError("");

    audio.click();
  }

  function place(choice: RouletteChoice) {
    try {
      commit(
        addChip(positions, choice, chip)
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Не удалось добавить фишку"
      );
    }
  }

  function remove(choice: RouletteChoice) {
    const key = choiceKey(choice);

    commit(
      positions.filter(
        item => choiceKey(item.choice) !== key
      )
    );
  }

  function zone(
    label: string,
    choice: RouletteChoice,
    color = ""
  ) {
    const key = choiceKey(choice);

    const value = positions.find(
      item => choiceKey(item.choice) === key
    )?.amount;

    const covered =
      choice.kind === "straight" &&
      hover &&
      rouletteMultiplier(
        hover,
        choice.value!
      ) > 0;

    return (
      <button
        key={key}
        data-testid={`zone-${key}`}
        disabled={disabled}
        className={[
          "zone",
          "multi-zone",
          color,
          covered ? "covered" : "",
          value ? "occupied" : ""
        ].join(" ")}

        onMouseEnter={() => setHover(choice)}
        onMouseLeave={() => setHover(null)}

        onClick={() => place(choice)}

        onContextMenu={event => {
          event.preventDefault();

          if (!disabled) {
            remove(choice);
          }
        }}
      >
        {label}

        {value && (
          <span className="placed-chip">
            {value / 100}
          </span>
        )}
      </button>
    );
  }

  function number(value: number) {
    return zone(
      String(value),
      { kind: "straight", value },
      value === 0
        ? "green"
        : RED.has(value)
          ? "red"
          : "black"
    );
  }

  return (
    <section className="roulette-table">
      <div className="roulette-scroll">
        <div className="roulette-body">
          <div className="zero">
            {number(0)}
          </div>

          <div className="roulette-numbers">
            {[3, 2, 1].map(offset => (
              <div className="roulette-row" key={offset}>
                {Array.from(
                  { length: 12 },
                  (_, i) => number(i * 3 + offset)
                )}

                {zone("2:1", {
                  kind: "column",
                  value: offset
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="zones">
          {[1, 2, 3].map(value =>
            zone(
              `${(value - 1) * 12 + 1}–${value * 12}`,
              { kind: "dozen", value }
            )
          )}
        </div>

        <div className="zones">
          {zone("ЧЁТ", { kind: "even" })}

          {zone(
            "КРАСНОЕ",
            { kind: "red" },
            "red"
          )}

          {zone(
            "ЧЁРНОЕ",
            { kind: "black" },
            "black"
          )}

          {zone("НЕЧЁТ", { kind: "odd" })}
        </div>
      </div>

      <div className="chips">
        {chips.map(value => (
          <button
            key={value}
            disabled={disabled}
            data-testid={`chip-${value}`}

            className={
              value === chip
                ? "chip selected-chip"
                : "chip"
            }

            onClick={() => {
              setChip(value);
              audio.click();
            }}
          >
            {value / 100}
          </button>
        ))}
      </div>

      <div className="roulette-tools">
        <button
          className="secondary row"
          disabled={!undo.length || disabled}
          onClick={() => {
            setPositions(undo[undo.length - 1] ?? []);
            setUndo(undo.slice(0, -1));
            setError("");
          }}
        >
          <Undo2 size={16} />
          Отменить
        </button>

        <button
          className="secondary row"
          disabled={!positions.length || disabled}
          onClick={() => commit([])}
        >
          <Trash2 size={16} />
          Очистить
        </button>

        <button
          className="secondary row"
          disabled={
            disabled ||
            !positions.length ||
            total * 2 > Math.min(balance, MAX_BET)
          }
          onClick={() => {
            commit(
              positions.map(item => ({
                ...item,
                amount: item.amount * 2
              }))
            );
          }}
        >
          <CopyPlus size={16} />
          Удвоить
        </button>
      </div>

      <div className="row between">
        <span>
          Позиций: {positions.length}
        </span>

        <strong data-testid="roulette-total">
          {credits(total)} DEMO
        </strong>
      </div>

      {error && <p className="danger">{error}</p>}

      <button
        data-testid="roulette-spin"
        className="primary large"
        disabled={
          disabled ||
          !positions.length ||
          total > balance
        }
        onClick={() => void onSpin(positions)}
      >
        {disabled
          ? "Вращение..."
          : `Вращать · ${credits(total)}`}
      </button>
    </section>
  );
}
```

В `app/globals.css` добавить:

```css
.multi-zone {
  position: relative;
  overflow: visible;
  isolation: isolate;
}

.multi-zone.occupied {
  padding-bottom: 13px;
}

.placed-chip {
  display: grid;
  place-items: center;

  position: absolute;

  left: 50%;
  bottom: -3px;

  transform: translateX(-50%);

  z-index: 3;

  min-width: 23px;
  height: 23px;

  padding: 2px 5px;

  color: #fff6cf;
  background: #232039;

  border: 2px dashed #ffc86b;
  border-radius: 50%;

  font-size: 10px;
  font-weight: 800;

  box-shadow:
    0 3px 6px #0008,
    0 0 9px #ffd16b35;

  pointer-events: none;
}

.selected-chip {
  transform: translateY(-4px);

  box-shadow:
    0 0 0 3px #48f6be,
    0 0 25px #48f6be52;
}

.roulette-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.roulette-tools button {
  flex: 1;
  justify-content: center;
  font-size: 12px;
}

.roulette-row .multi-zone {
  min-height: 48px;
}

.roulette-body {
  min-width: 580px;
}

.zones {
  min-width: 580px;
}
```

---

# 9. Агент 4 — Синхронизация отображения результатов

Ранее сервер немедленно отправлял новый баланс, после чего пользователь уже знал результат, пока колесо продолжало вращаться.

Теперь вводим отдельный слой:

```text
Authoritative State — фактическое состояние сервера
Presentation State  — отображаемое состояние клиента
```

Пример:

```text
Баланс: 10 000
Ставка: 100
Выплата: 3 600

Сразу после ставки:
    отображается 9 900

Во время анимации:
    отображается 9 900

После физической остановки:
    отображается 13 500
```

При этом сервер уже завершил транзакцию и результат нельзя изменить.

---

## Файл: `client/presentation.ts`

```ts
import type {
  Player,
  BetView
} from "@/shared/contracts";

export interface Presentation {
  bet: BetView;
  authoritative: Player;
  displayed: Player;
  startedAt: number;
}

export function beginPresentation(
  previous: Player,
  incoming: Player
): Presentation | null {
  const previousIds = new Set(
    previous.history.map(item => item.id)
  );

  const bet = incoming.history.find(
    item => !previousIds.has(item.id)
  );

  if (!bet) return null;

  if (
    bet.game !== "ROULETTE" &&
    bet.game !== "DICE" &&
    bet.game !== "MINES"
  ) {
    return null;
  }

  const displayed: Player = {
    ...incoming,

    balance: Math.max(
      0,
      incoming.balance - bet.payout
    ),

    history: incoming.history.filter(
      item => item.id !== bet.id
    )
  };

  return {
    bet,
    authoritative: incoming,
    displayed,
    startedAt: Date.now()
  };
}
```

## Изменения `client/store.ts`

Добавить:

```ts
import {
  beginPresentation,
  type Presentation
} from "./presentation";
```

В интерфейс Store:

```ts
presentation: Presentation | null;

finishPresentation: (
  betId: string
) => void;
```

В начальное состояние:

```ts
presentation: null,
```

Реализация окончания презентации:

```ts
finishPresentation(betId) {
  const active = get().presentation;

  if (!active || active.bet.id !== betId) {
    return;
  }

  set({
    player: active.authoritative,
    presentation: null
  });

  if (active.bet.payout > 0) {
    audio.win();
  }
},
```

Заменить обработчик `player:state`:

```ts
socket.on("player:state", incoming => {
  const current = get();

  const previous = current.player;

  remember(
    `fair:${incoming.id}:${incoming.nonce}`,
    incoming.commitment
  );

  if (!previous) {
    set({ player: incoming });
    return;
  }

  if (current.presentation) {
    const presentation = current.presentation;

    const displayed = {
      ...incoming,

      balance: Math.max(
        0,
        incoming.balance - presentation.bet.payout
      ),

      history: incoming.history.filter(
        item => item.id !== presentation.bet.id
      )
    };

    set({
      presentation: {
        ...presentation,
        authoritative: incoming,
        displayed
      },

      player: displayed
    });

    return;
  }

  const presentation = beginPresentation(
    previous,
    incoming
  );

  if (
    presentation &&
    presentation.bet.game === current.game
  ) {
    set({
      player: presentation.displayed,
      presentation
    });

    return;
  }

  set({ player: incoming });

  const last = incoming.history[0];

  if (
    last &&
    previous.history[0]?.id !== last.id &&
    last.status === "WON"
  ) {
    audio.win();
  }
});
```

В начале `action(action)` изменить проверку:

```ts
const {
  socket,
  busy,
  connected,
  presentation
} = get();

if (
  !socket ||
  busy ||
  !connected ||
  (
    presentation &&
    action.type !== "cashout"
  )
) {
  return Promise.resolve(false);
}
```

В методе `choose(game)`:

```ts
choose(game) {
  const presentation = get().presentation;

  if (presentation) {
    get().finishPresentation(
      presentation.bet.id
    );
  }

  audio.click();
  audio.stopRocket();

  set({ game, error: "" });
},
```

В обработчике `disconnect`:

```ts
socket.on("disconnect", () => {
  audio.stopRocket();

  const presentation = get().presentation;

  set({
    connected: false,
    busy: false,

    player: presentation
      ? presentation.authoritative
      : get().player,

    presentation: null
  });
});
```

### Обновление `components/Scene.tsx`

В `SceneProps` добавить:

```ts
onComplete?: () => void;
```

Компоненты подключать следующим образом:

```tsx
{props.game === "ROULETTE" && (
  <Roulette
    bet={props.latest}
    onComplete={props.onComplete}
  />
)}

{props.game === "MINES" && (
  <Mines
    mine={props.mine}
    result={props.latest}
    onCell={props.onCell}
    onComplete={props.onComplete}
  />
)}

{props.game === "DICE" && (
  <Dice
    bet={props.latest}
    onComplete={props.onComplete}
  />
)}
```

В fallback-компоненте для завершения презентации без WebGL добавить:

```tsx
function Fallback(props: SceneProps) {
  const {
    mine,
    onCell,
    game,
    latest,
    onComplete
  } = props;

  useEffect(() => {
    if (!latest || !onComplete) return;

    const timeout = window.setTimeout(
      onComplete,
      900
    );

    return () => clearTimeout(timeout);
  }, [latest?.id, onComplete]);

  return (
    <div className="fallback">
      <p>Режим без WebGL</p>

      {game === "MINES" ? (
        <div className="fallback-grid">
          {Array.from({ length: 25 }, (_, index) => (
            <button
              key={index}
              disabled={
                !mine ||
                mine.opened.includes(index)
              }
              onClick={() => onCell(index)}
            >
              {mine?.opened.includes(index)
                ? "◆"
                : index + 1}
            </button>
          ))}
        </div>
      ) : (
        <strong>
          {onComplete
            ? "Расчёт результата..."
            : latest?.outcome ?? "Ожидание"}
        </strong>
      )}
    </div>
  );
}
```

### Обновление `client/Casino.tsx`

В начало импорта React добавить `useCallback`.

Внутри `Casino`:

```tsx
const presentation = useCasino(
  s => s.presentation
);

const finishPresentation = useCasino(
  s => s.finishPresentation
);

const presentedBet =
  presentation?.bet.game === game
    ? presentation.bet
    : undefined;

const presentationId = presentedBet?.id;

const completeAnimation = useCallback(() => {
  if (presentationId) {
    finishPresentation(presentationId);
  }
}, [presentationId, finishPresentation]);

useEffect(() => {
  if (!presentationId) return;

  const timeout = window.setTimeout(
    completeAnimation,
    18000
  );

  return () => clearTimeout(timeout);
}, [presentationId, completeAnimation]);
```

В `Scene`:

```tsx
<Scene
  key={game}
  game={game}
  crash={crash}

  latest={
    presentedBet ??
    latest
  }

  mine={player?.mine ?? null}

  onComplete={
    presentedBet
      ? completeAnimation
      : undefined
  }

  onCell={cell => {
    if (!player?.mine) return;

    void action({
      type: "reveal",
      roundId: player.mine.roundId,
      revision: player.mine.opened.length,
      cell
    });
  }}
/>
```

Условие отображения `result-pill` заменить на:

```tsx
{game !== "CRASH" &&
  latest &&
  !presentation &&
  !(game === "MINES" && player?.mine) && (
    <div
      className="result-pill"
      data-testid="game-result"
    >
      {game !== "MINES" && (
        <span>
          Выпало: {latest.outcome}
        </span>
      )}

      <strong
        className={
          latest.payout
            ? "positive"
            : "danger"
        }
      >
        {latest.payout
          ? `+${credits(latest.payout)}`
          : "Нет выигрыша"}
      </strong>
    </div>
  )}
```

Для индикатора анимации:

```tsx
{presentation && (
  <div
    className="animation-status"
    data-testid="animation-active"
  >
    <span className="animation-spinner" />

    {presentation.bet.game === "ROULETTE"
      ? "Колесо вращается"
      : presentation.bet.game === "DICE"
        ? "Бросок кубика"
        : "Раскрытие поля"}
  </div>
)}
```

CSS:

```css
.animation-status {
  position: absolute;

  left: 50%;
  bottom: 18px;

  transform: translateX(-50%);

  display: flex;
  align-items: center;
  gap: 10px;

  background: #0a1425dd;
  backdrop-filter: blur(15px);

  color: #d8e7fc;

  border: 1px solid #ffffff15;
  border-radius: 13px;

  padding: 12px 18px;

  pointer-events: none;
}

.animation-spinner {
  width: 15px;
  height: 15px;

  border: 2px solid #48f6be35;
  border-top-color: #48f6be;
  border-radius: 50%;

  animation: orbit-spinner 0.7s linear infinite;
}

@keyframes orbit-spinner {
  to {
    transform: rotate(360deg);
  }
}
```

---

## Обновление панели Controls

Удалить старые:

```ts
const [animating, setAnimating] = useState(false);
const timer = useRef<number | null>(null);
```

А также связанный с `timer` эффект и старую функцию `instant()`.

Вместо них:

```tsx
const presentation = useCasino(
  s => s.presentation
);

const animating = Boolean(presentation);
```

Этот хук необходимо разместить до условного `return`, как и остальные React-хуки.

После проверки `if (!player) return null`:

```tsx
const blocked =
  busy ||
  !connected ||
  animating;
```

Ветку Roulette полностью заменить:

```tsx
{game === "ROULETTE" && (
  <RouletteTable
    balance={player.balance}
    disabled={blocked}

    onSpin={positions =>
      action({
        type: "roulette",
        nonce: player.nonce,
        positions
      })
    }
  />
)}
```

Основной `stake-box` показывать только для остальных игр:

```tsx
{game !== "ROULETTE" && (
  <div className="stake-box">
    <label>Размер ставки · DEMO</label>

    <div className="row">
      <input
        data-testid="stake-input"
        type="number"
        min="0.1"
        max="1000"
        step="0.1"
        value={amount}
        onChange={event =>
          setAmount(event.target.value)
        }
      />

      <button
        className="secondary"
        onClick={() => adjust(0.5)}
      >
        ½
      </button>

      <button
        className="secondary"
        onClick={() => adjust(2)}
      >
        2×
      </button>

      <button
        className="secondary"
        onClick={() => setAmount(
          (
            Math.min(player.balance, MAX_BET) /
            100
          ).toFixed(2)
        )}
      >
        Max
      </button>
    </div>
  </div>
)}
```

Кнопка Dice:

```tsx
<button
  data-testid="dice-roll"
  className="primary large"
  disabled={blocked}

  onClick={() => {
    void action({
      type: "dice",
      amount: stake,
      nonce: player.nonce,
      face
    });
  }}
>
  {animating
    ? "Бросок..."
    : "Бросить кубик"}
</button>
```

Удалить из `Controls` свойства `choice`, `setChoice`, а из `Casino` — соответствующий `useState`, поскольку управление фишками теперь полностью находится в `RouletteTable`.

Итоговый вызов:

```tsx
<Controls
  key={game}
  game={game}
  amount={amount}
  setAmount={setAmount}
/>
```

### Защита от преждевременного раскрытия через Live Wins

В предыдущей версии `live:bet` отправлялся всем клиентам, включая владельца ставки.

Добавить в `LiveBet`:

```ts
userId: string;
betId: string;
```

В `server/index.ts` внутри `publish`:

```ts
io.emit("live:bet", {
  userId: player.id,
  betId: bet.id,
  name: player.name,
  game: bet.game,
  amount: bet.amount,
  payout: bet.payout,
  multiplier: bet.multiplier
});
```

В обработчике `live:bet` на клиенте:

```ts
socket.on("live:bet", item => {
  if (
    item.userId === get().player?.id &&
    item.game !== "CRASH"
  ) {
    return;
  }

  set(state => ({
    feed: [item, ...state.feed].slice(0, 35)
  }));
});
```

А внутри `finishPresentation` после завершения успешной ставки:

```ts
if (active.bet.payout > 0) {
  const item = {
    userId: active.authoritative.id,
    betId: active.bet.id,

    name: active.authoritative.name,
    game: active.bet.game,

    amount: active.bet.amount,
    payout: active.bet.payout,
    multiplier: active.bet.multiplier
  };

  set(state => ({
    feed: [
      item,
      ...state.feed.filter(
        existing => existing.betId !== item.betId
      )
    ].slice(0, 35)
  }));

  audio.win();
}
```

Это заменяет предыдущий блок с одиночным `audio.win()`.

Результат остаётся доступным в сетевом сообщении, что нормально для презентационного слоя. Реализован именно запрет преждевременного отображения результата в интерфейсе, а не криптографическое сокрытие уже рассчитанного раунда от владельца браузера.

---

# 10. Агент 3 — Дополнительная детализация ракеты

В первой версии ракета состояла из слишком простых геометрических форм. Улучшим конструкцию.

## Изменения

- Профилированный корпус с плавными переходами.
- Кольца усиления.
- Сегментированные панели.
- Объёмные стабилизаторы.
- Профилированное сопло.
- Многослойное стекло.
- Крепёжные элементы.
- Термические кольца двигателя.

## Файл: `scenes/Rocket.tsx`

Заменить функцию `RocketModel()`.

```tsx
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
```

В `Exhaust` скорректировать начало пламени:

```ts
positions[i * 3 + 1] =
  -1.18 - age * (0.6 + power);
```

Это исключает начало пламени внутри изменённого сопла.

---

# 11. Агент 5 — Версионируемые миграции Prisma

Удаляем `prisma db push` из основного сценария установки.

Теперь используется:

```bash
prisma migrate deploy
```

## Файл: `prisma/migrations/migration_lock.toml`

```toml
provider = "sqlite"
```

## Файл: `prisma/migrations/20260101000000_initial/migration.sql`

```sql
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tokenHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    "balance" BIGINT NOT NULL DEFAULT 1000000,

    "clientSeed" TEXT NOT NULL,
    "serverSeed" TEXT NOT NULL,

    "nonce" INTEGER NOT NULL DEFAULT 0,

    "faucetAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "GameRound" (
    "id" TEXT NOT NULL PRIMARY KEY,

    "game" TEXT NOT NULL,
    "status" TEXT NOT NULL,

    "serverSeed" TEXT NOT NULL,
    "clientSeed" TEXT NOT NULL,
    "commitment" TEXT NOT NULL,

    "nonce" INTEGER NOT NULL,

    "outcome" INTEGER,

    "data" TEXT NOT NULL DEFAULT '{}',

    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME
);

CREATE TABLE "Bet" (
    "id" TEXT NOT NULL PRIMARY KEY,

    "userId" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,

    "amount" BIGINT NOT NULL,
    "payout" BIGINT NOT NULL DEFAULT 0,

    "multiplier" INTEGER NOT NULL DEFAULT 0,
    "autoCashout" INTEGER NOT NULL DEFAULT 0,

    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "details" TEXT NOT NULL DEFAULT '{}',

    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" DATETIME,

    CONSTRAINT "Bet_userId_fkey"
        FOREIGN KEY ("userId")
        REFERENCES "User" ("id")
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT "Bet_roundId_fkey"
        FOREIGN KEY ("roundId")
        REFERENCES "GameRound" ("id")
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);

CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL PRIMARY KEY,

    "userId" TEXT NOT NULL,
    "betId" TEXT,

    "kind" TEXT NOT NULL,

    "delta" BIGINT NOT NULL,
    "balance" BIGINT NOT NULL,

    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transaction_userId_fkey"
        FOREIGN KEY ("userId")
        REFERENCES "User" ("id")
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT "Transaction_betId_fkey"
        FOREIGN KEY ("betId")
        REFERENCES "Bet" ("id")
        ON DELETE SET NULL
        ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "User_tokenHash_key"
    ON "User"("tokenHash");

CREATE INDEX "GameRound_game_status_idx"
    ON "GameRound"("game", "status");

CREATE UNIQUE INDEX "Bet_userId_roundId_key"
    ON "Bet"("userId", "roundId");

CREATE INDEX "Bet_userId_status_idx"
    ON "Bet"("userId", "status");

CREATE INDEX "Bet_roundId_status_idx"
    ON "Bet"("roundId", "status");

CREATE UNIQUE INDEX "Transaction_betId_kind_key"
    ON "Transaction"("betId", "kind");

CREATE INDEX "Transaction_userId_createdAt_idx"
    ON "Transaction"("userId", "createdAt");
```

Для чистой базы:

```bash
npx prisma migrate deploy
```

Если база уже создана первой версией через `db push`, нельзя без проверки применять начальную миграцию поверх существующих таблиц. Сначала следует сделать резервную копию, сравнить текущую схему с миграцией и при их соответствии зарегистрировать baseline:

```bash
npx prisma migrate resolve --applied 20260101000000_initial
```

---

# 12. Агент 5 — Автоматизированные тесты физики

## Файл: `tests/physics.test.ts`

```ts
import {
  describe,
  it,
  expect
} from "vitest";

import * as THREE from "three";

import {
  simulateDice
} from "../scenes/physics/dicePhysics";

import {
  simulateRoulette,
  ROULETTE
} from "../scenes/physics/roulettePhysics";

import { WHEEL } from "../shared/fair";

const normals: Record<
  number,
  [number, number, number]
> = {
  1: [0, 0, 1],
  2: [0, 1, 0],
  3: [1, 0, 0],
  4: [-1, 0, 0],
  5: [0, -1, 0],
  6: [0, 0, -1]
};

describe("Физика кубика", () => {
  it.each([1, 2, 3, 4, 5, 6])(
    "правильно показывает грань %i",
    face => {
      const simulation = simulateDice(face);

      const last = simulation.frames[
        simulation.frames.length - 1
      ];

      const quaternion = new THREE.Quaternion()
        .fromArray(last.quaternion);

      const normal = new THREE.Vector3(
        ...normals[face]
      );

      normal.applyQuaternion(
        simulation.markingRotation
      );

      normal.applyQuaternion(quaternion);

      expect(normal.y).toBeGreaterThan(0.998);

      expect(simulation.duration).toBeGreaterThan(0);

      expect(simulation.frames.length)
        .toBeGreaterThan(10);

      for (const frame of simulation.frames) {
        expect(frame.position.every(Number.isFinite))
          .toBe(true);

        expect(frame.quaternion.every(Number.isFinite))
          .toBe(true);
      }
    },
    15000
  );
});

describe("Физика рулетки", () => {
  it.each([0, 1, 7, 17, 24, 32, 36])(
    "попадает в серверный сектор %i",
    number => {
      const simulation = simulateRoulette(number);

      const last = simulation.frames[
        simulation.frames.length - 1
      ];

      const [x, , z] = last.position;

      const radius = Math.hypot(x, z);

      expect(radius)
        .toBeGreaterThan(ROULETTE.innerRadius);

      expect(radius)
        .toBeLessThan(ROULETTE.dividerEnd);

      const angle =
        Math.atan2(-z, x) +
        simulation.offset;

      const step = Math.PI * 2 / 37;

      const index = (
        Math.round((angle - Math.PI / 2) / step) %
        37 + 37
      ) % 37;

      expect(WHEEL[index]).toBe(number);

      expect(simulation.duration).toBeGreaterThan(0);
    },
    30000
  );
});
```

---

## Файл: `tests/roulette.test.ts`

```ts
import {
  describe,
  it,
  expect
} from "vitest";

import {
  addChip,
  settleRoulette,
  validatePositions,

  type RoulettePosition
} from "../shared/roulette";

describe("Мультиставки рулетки", () => {
  it("суммирует фишки одной позиции", () => {
    const first = addChip(
      [],
      { kind: "red" },
      1000
    );

    const second = addChip(
      first,
      { kind: "red" },
      2500
    );

    expect(second).toEqual([
      {
        choice: { kind: "red" },
        amount: 3500
      }
    ]);
  });

  it("корректно считает пересекающиеся зоны", () => {
    const positions: RoulettePosition[] = [
      {
        choice: {
          kind: "straight",
          value: 1
        },
        amount: 1000
      },

      {
        choice: { kind: "red" },
        amount: 2500
      },

      {
        choice: {
          kind: "dozen",
          value: 1
        },
        amount: 1000
      },

      {
        choice: {
          kind: "column",
          value: 1
        },
        amount: 500
      },

      {
        choice: { kind: "odd" },
        amount: 2000
      }
    ];

    const result = settleRoulette(positions, 1);

    expect(result.totalStake).toBe(7000);

    expect(result.totalPayout).toBe(
      36000 +
      5000 +
      3000 +
      1500 +
      4000
    );
  });

  it("ноль не выигрывает внешние ставки", () => {
    const result = settleRoulette(
      [
        {
          choice: { kind: "black" },
          amount: 1000
        },

        {
          choice: { kind: "even" },
          amount: 1000
        },

        {
          choice: {
            kind: "straight",
            value: 0
          },
          amount: 1000
        }
      ],
      0
    );

    expect(result.totalPayout).toBe(36000);
  });

  it("отклоняет повторяющиеся позиции", () => {
    expect(() => validatePositions([
      {
        choice: { kind: "red" },
        amount: 1000
      },
      {
        choice: { kind: "red" },
        amount: 5000
      }
    ])).toThrow();
  });

  it("отклоняет превышение общего лимита", () => {
    expect(() => validatePositions([
      {
        choice: { kind: "red" },
        amount: 100000
      },
      {
        choice: { kind: "black" },
        amount: 10
      }
    ])).toThrow();
  });

  it("не принимает пустой стол", () => {
    expect(() => validatePositions([])).toThrow();
  });
});
```

В предыдущем `tests/fair.test.ts` тест некорректного сектора следует обновить под новый контракт:

```ts
it("отклоняет неверный сектор рулетки", () => {
  expect(actionSchema.safeParse({
    type: "roulette",
    nonce: 0,

    positions: [
      {
        amount: 100,
        choice: {
          kind: "straight",
          value: 37
        }
      }
    ]
  }).success).toBe(false);
});
```

---

# 13. Агент 5 — Playwright E2E

Добавляем браузерные сценарии:

- Регистрация анонимного игрока.
- Пополнение демо-баланса.
- Проверка cooldown.
- Бросок кубика.
- Отложенное отображение результата.
- Раскладка фишек.
- Отмена операций рулетки.
- Мультиставки.
- Восстановление соединения.
- Сохранение партии Mines после перезагрузки.
- Проверка WebGL fallback.
- Проверка мобильного интерфейса.
- Синхронизация чата между вкладками.

## Файл: `vitest.config.ts`

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",

    include: [
      "tests/**/*.test.ts"
    ],

    exclude: [
      "tests/e2e/**",
      "node_modules/**",
      ".next/**"
    ],

    testTimeout: 30000,
    hookTimeout: 30000
  }
});
```

Тесты Vitest отделены от Playwright, чтобы один runner не пытался запускать тесты другого.

---

## Файл: `playwright.config.ts`

```ts
import {
  defineConfig,
  devices
} from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",

  timeout: 45000,

  expect: {
    timeout: 25000
  },

  workers: 1,

  retries: process.env.CI ? 1 : 0,

  reporter: [
    ["list"],
    ["html", { open: "never" }]
  ],

  use: {
    baseURL: "http://127.0.0.1:3100",

    trace: "retain-on-failure",
    screenshot: "only-on-failure",

    video: "retain-on-failure"
  },

  projects: [
    {
      name: "desktop-chromium",

      use: {
        ...devices["Desktop Chrome"],

        viewport: {
          width: 1440,
          height: 960
        },

        launchOptions: {
          args: [
            "--enable-webgl",
            "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader"
          ]
        }
      }
    },

    {
      name: "mobile-chromium",

      use: {
        ...devices["Pixel 7"]
      }
    }
  ],

  webServer: {
    command: "npm run dev:e2e",

    url: "http://127.0.0.1:3100/api/health",

    reuseExistingServer: false,

    timeout: 180000,

    env: {
      PORT: "3100",
      HOST: "127.0.0.1",

      DATABASE_URL: "file:./e2e.db"
    }
  }
});
```

## Изменения для тестовых идентификаторов

В `client/Casino.tsx` добавить атрибуты:

```tsx
<div className="balance" data-testid="balance">
```

```tsx
<button
  className="faucet"
  data-testid="faucet"
  title="Пополнить демо-баланс на 1 000 кредитов"
  disabled={!connected}
  onClick={() => void action({ type: "faucet" })}
>
  <Plus size={20} />
</button>
```

Кнопкам навигации:

```tsx
data-testid={`nav-${item.id}`}
```

Для запуска Mines:

```tsx
data-testid="mines-start"
```

Для диапазона количества мин:

```tsx
data-testid="mines-count"
```

Кнопке получения выигрыша Mines:

```tsx
data-testid="mines-collect"
```

Профилю:

```tsx
<div
  className="profile"
  data-testid="profile"
>
  {player?.name ?? "Подключение"}
</div>
```

Для восстановления подключения:

```tsx
<div
  className="offline"
  data-testid="offline"
>
  Восстановление соединения...
</div>
```

---

## Файл: `tests/e2e/casino.spec.ts`

```ts
import {
  test,
  expect,
  type Page
} from "@playwright/test";

async function openCasino(page: Page) {
  await page.goto("/");

  await expect(
    page.getByTestId("faucet")
  ).toBeEnabled();

  await expect(
    page.getByTestId("balance")
  ).toContainText("DEMO");
}

test.describe("NEON ORBIT", () => {
  test("старт приложения", async ({ page }) => {
    await openCasino(page);

    await expect(
      page.getByTestId("nav-CRASH")
    ).toBeVisible();

    await expect(
      page.getByTestId("nav-DICE")
    ).toBeVisible();

    await expect(
      page.getByTestId("nav-MINES")
    ).toBeVisible();

    await expect(
      page.getByTestId("nav-ROULETTE")
    ).toBeVisible();
  });

  test("демо-кран и cooldown", async ({ page }) => {
    await openCasino(page);

    const balance = page.getByTestId("balance");

    await expect(balance).toContainText(
      /10\s?000/
    );

    await page.getByTestId("faucet").click();

    await expect(balance).toContainText(
      /11\s?000/
    );

    await page.getByTestId("faucet").click();

    await expect(
      page.getByRole("alert")
    ).toContainText("60 секунд");
  });

  test("Dice скрывает результат до окончания анимации",
    async ({ page }) => {
      await openCasino(page);

      await page.getByTestId("nav-DICE").click();

      await page.getByTestId("stake-input").fill("10");

      await page.getByTestId("dice-roll").click();

      await expect(
        page.getByTestId("animation-active")
      ).toBeVisible();

      await expect(
        page.getByTestId("game-result")
      ).toHaveCount(0);

      await expect(
        page.getByTestId("dice-roll")
      ).toBeDisabled();

      await expect(
        page.getByTestId("animation-active")
      ).toHaveCount(0);

      await expect(
        page.getByTestId("game-result")
      ).toBeVisible();

      await expect(
        page.getByTestId("dice-roll")
      ).toBeEnabled();
    }
  );

  test("отрицательная ставка отклоняется",
    async ({ page }) => {
      await openCasino(page);

      await page.getByTestId("nav-DICE").click();

      await page.getByTestId("stake-input").fill("-10");

      await page.getByTestId("dice-roll").click();

      await expect(
        page.getByRole("alert")
      ).toBeVisible();

      await expect(
        page.getByTestId("animation-active")
      ).toHaveCount(0);
    }
  );

  test("рулетка принимает множество позиций",
    async ({ page }) => {
      await openCasino(page);

      await page.getByTestId("nav-ROULETTE").click();

      await page.getByTestId("chip-1000").click();

      await page
        .getByTestId("zone-straight:17")
        .click();

      await page
        .getByTestId("zone-red:")
        .click();

      await page
        .getByTestId("zone-dozen:1")
        .click();

      await expect(
        page.getByTestId("roulette-total")
      ).toContainText("30");

      await page.getByTestId("roulette-spin").click();

      await expect(
        page.getByTestId("animation-active")
      ).toBeVisible();

      await expect(
        page.getByTestId("roulette-spin")
      ).toBeDisabled();

      await expect(
        page.getByTestId("game-result")
      ).toBeVisible();

      await expect(
        page.getByTestId("roulette-spin")
      ).toBeEnabled();
    }
  );

  test("отмена фишек рулетки", async ({ page }) => {
    await openCasino(page);

    await page.getByTestId("nav-ROULETTE").click();

    await page
      .getByTestId("zone-red:")
      .click();

    await page
      .getByTestId("zone-black:")
      .click();

    await expect(
      page.getByTestId("roulette-total")
    ).toContainText("20");

    await page
      .getByRole("button", { name: "Отменить" })
      .click();

    await expect(
      page.getByTestId("roulette-total")
    ).toContainText("10");

    await page
      .getByRole("button", { name: "Очистить" })
      .click();

    await expect(
      page.getByTestId("roulette-spin")
    ).toBeDisabled();
  });

  test("Mines восстанавливается после перезагрузки",
    async ({ page }) => {
      await openCasino(page);

      await page.getByTestId("nav-MINES").click();

      await page.getByTestId("mines-start").click();

      await expect(
        page.getByTestId("mines-collect")
      ).toBeVisible();

      await page.reload();

      await expect(
        page.getByTestId("faucet")
      ).toBeEnabled();

      await page.getByTestId("nav-MINES").click();

      await expect(
        page.getByTestId("mines-collect")
      ).toBeVisible();

      await expect(
        page.getByTestId("mines-start")
      ).toHaveCount(0);
    }
  );

  test("работает без WebGL", async ({ page }) => {
    await page.addInitScript(() => {
      const original =
        HTMLCanvasElement.prototype.getContext;

      Object.defineProperty(
        HTMLCanvasElement.prototype,
        "getContext",
        {
          configurable: true,

          value: function (
            this: HTMLCanvasElement,
            type: string,
            ...args: unknown[]
          ) {
            if (type === "webgl2" || type === "webgl") {
              return null;
            }

            return Reflect.apply(
              original,
              this,
              [type, ...args]
            );
          }
        }
      );
    });

    await openCasino(page);

    await page.getByTestId("nav-MINES").click();

    await expect(
      page.getByText("Режим без WebGL")
    ).toBeVisible();

    await page.getByTestId("mines-start").click();

    const cells = page.locator(
      ".fallback-grid button"
    );

    await expect(cells).toHaveCount(25);

    await expect(cells.first()).toBeEnabled();

    await cells.first().click();
  });

  test("восстанавливает соединение",
    async ({ page, context }) => {
      await openCasino(page);

      await context.setOffline(true);

      await expect(
        page.getByTestId("offline")
      ).toBeVisible({
        timeout: 30000
      });

      await context.setOffline(false);

      await expect(
        page.getByTestId("offline")
      ).toHaveCount(0, {
        timeout: 30000
      });

      await expect(
        page.getByTestId("faucet")
      ).toBeEnabled();
    }
  );

  test("чат синхронизируется между игроками",
    async ({ browser }) => {
      const first = await browser.newContext();
      const second = await browser.newContext();

      const a = await first.newPage();
      const b = await second.newPage();

      try {
        await openCasino(a);
        await openCasino(b);

        const message = `NEON-${Date.now()}`;

        await a.getByPlaceholder(
          "Сообщение..."
        ).fill(message);

        await a.getByPlaceholder(
          "Сообщение..."
        ).press("Enter");

        await expect(
          b.getByText(message)
        ).toBeVisible();
      } finally {
        await first.close();
        await second.close();
      }
    }
  );

  test("интерфейс не выходит за пределы viewport",
    async ({ page }) => {
      await openCasino(page);

      await page.getByTestId("nav-ROULETTE").click();

      const size = await page.evaluate(() => ({
        documentWidth:
          document.documentElement.scrollWidth,

        viewportWidth:
          window.innerWidth
      }));

      expect(size.documentWidth)
        .toBeLessThanOrEqual(size.viewportWidth + 1);
    }
  );
});
```

В тесте чата для новых контекстов браузера необходимо передать `baseURL`, так как они создаются непосредственно через `browser.newContext()`, а не через подготовленный fixture:

```ts
const first = await browser.newContext({
  baseURL: "http://127.0.0.1:3100"
});

const second = await browser.newContext({
  baseURL: "http://127.0.0.1:3100"
});
```

Для теста переподключения увеличить индивидуальный тайм-аут:

```ts
test.setTimeout(75000);
```

Поместить эту строку в начало тела соответствующего теста.

---

# 14. Агент 5 — Обновлённый `package.json`

Фиксируем основные версии пакетов, чтобы уменьшить вероятность изменений при повторной установке.

## Файл: `package.json`

```json
{
  "name": "neon-orbit",
  "version": "2.0.0",
  "private": true,
  "engines": {
    "node": ">=22.0.0"
  },
  "scripts": {
    "setup": "npm install && prisma generate && prisma migrate deploy",
    "setup:qa": "npm run setup && playwright install chromium",
    "dev": "tsx server/index.ts",
    "dev:e2e": "prisma migrate deploy && tsx server/index.ts",
    "build": "prisma generate && next build",
    "start": "cross-env NODE_ENV=production tsx server/index.ts",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:physics": "vitest run tests/physics.test.ts",
    "test:e2e": "playwright test",
    "test:e2e:desktop": "playwright test --project=desktop-chromium",
    "test:e2e:mobile": "playwright test --project=mobile-chromium",
    "test:e2e:ui": "playwright test --ui",
    "test:report": "playwright show-report",
    "check": "prisma validate && npm run typecheck && npm test && npm run build",
    "check:full": "npm run check && npm run test:e2e",
    "db:studio": "prisma studio",
    "db:deploy": "prisma migrate deploy",
    "db:status": "prisma migrate status",
    "db:migrate": "prisma migrate dev"
  },
  "dependencies": {
    "@noble/hashes": "1.8.0",
    "@prisma/client": "6.7.0",
    "@react-three/drei": "9.122.0",
    "@react-three/fiber": "8.18.0",
    "@react-three/postprocessing": "2.19.1",
    "cannon-es": "0.20.0",
    "cross-env": "7.0.3",
    "express": "4.21.2",
    "lucide-react": "0.468.0",
    "next": "14.2.35",
    "postprocessing": "6.36.4",
    "react": "18.3.1",
    "react-dom": "18.3.1",
    "socket.io": "4.8.1",
    "socket.io-client": "4.8.1",
    "three": "0.172.0",
    "tsx": "4.19.3",
    "zustand": "5.0.3",
    "zod": "3.24.2"
  },
  "devDependencies": {
    "@playwright/test": "1.51.1",
    "@types/express": "4.17.21",
    "@types/node": "22.13.0",
    "@types/react": "18.3.18",
    "@types/react-dom": "18.3.5",
    "@types/three": "0.172.0",
    "autoprefixer": "10.4.21",
    "postcss": "8.5.3",
    "prisma": "6.7.0",
    "tailwindcss": "3.4.17",
    "typescript": "5.8.2",
    "vitest": "3.0.9"
  }
}
```

При первом доступном запуске необходимо сгенерировать и сохранить `package-lock.json`. Именно он фиксирует полное дерево транзитивных зависимостей. Одних точных версий в `package.json` для этого недостаточно.

Не следует применять `--force` или `--legacy-peer-deps` для сокрытия конфликтов совместимости.

---

# 15. Агент 5 — Непрерывная интеграция

## Файл: `.github/workflows/qa.yml`

Добавляем автоматическую проверку каждого обновления репозитория.

```yaml
name: NEON ORBIT QA

on:
  push:
  pull_request:

jobs:
  quality:
    runs-on: ubuntu-latest

    timeout-minutes: 25

    env:
      DATABASE_URL: file:./ci.db
      NEXT_TELEMETRY_DISABLED: "1"

    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Install dependencies
        run: |
          if [ -f package-lock.json ]; then
            npm ci
          else
            npm install
          fi

      - name: Generate Prisma Client
        run: npx prisma generate

      - name: Validate schema
        run: npx prisma validate

      - name: Deploy migrations
        run: npx prisma migrate deploy

      - name: Dependency tree
        run: npm ls --all

      - name: TypeScript
        run: npm run typecheck

      - name: Unit tests
        run: npm test

      - name: Production build
        run: npm run build

      - name: Install Chromium
        run: npx playwright install --with-deps chromium

      - name: Browser tests
        run: npm run test:e2e

      - name: Store Playwright report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-report
          path: playwright-report/
          retention-days: 14
```

Дополнить `.gitignore`:

```gitignore
playwright-report/
test-results/
blob-report/
coverage/
artifacts/

prisma/*.db
prisma/*.db-journal
prisma/*.db-shm
prisma/*.db-wal
```

Папку `prisma/migrations` игнорировать нельзя.

---

# 16. Проверка совместимости TypeScript

При статическом рассмотрении необходимо обратить внимание на тип `world.solver` в Cannon-es.

В зависимости от объявления типов `world.solver` может иметь базовый интерфейс `Solver`, не содержащий публичного поля `iterations`.

Поэтому в обоих физических модулях вместо:

```ts
world.solver.iterations = 24;
```

использовать:

```ts
const solver = new CANNON.GSSolver();

solver.iterations = 24;
solver.tolerance = 0.000001;

world.solver = solver;
```

Для рулетки:

```ts
const solver = new CANNON.GSSolver();

solver.iterations = 18;
solver.tolerance = 0.000001;

world.solver = solver;
```

Также на некоторых сочетаниях пакетов обнаруживаются конфликты peer dependencies между Three.js и `postprocessing`. Окончательную совместимость конкретного набора необходимо подтвердить следующими командами:

```bash
npm install
```

```bash
npm ls three
```

```bash
npm ls react react-dom
```

```bash
npm ls @react-three/fiber
```

```bash
npm ls @react-three/drei
```

```bash
npm ls postprocessing
```

```bash
npm run typecheck
```

---

# 17. План производительности

Целевые показатели, которые следует проверять на реальных устройствах:

| Метрика | Desktop | Mobile |
|---|---:|---:|
| Частота кадров | 60 FPS | 30–60 FPS |
| Физический шаг | 120 Hz | 120 Hz предварительно |
| Максимальный DPR | 1.65 | 1.25 |
| Тени | 1024² | 512² |
| Карта окружения | 256² | 128² |
| Частицы взрыва | 180 | 80–120 |
| Частицы двигателя | 260 | 140 |
| WebSocket Crash | 20 Hz | 20 Hz |

Для адаптации графики добавить в `components/Scene.tsx`:

```tsx
const [mobile, setMobile] = useState(false);

useEffect(() => {
  const media = window.matchMedia(
    "(max-width: 768px)"
  );

  const update = () => setMobile(media.matches);

  update();

  media.addEventListener("change", update);

  return () => {
    media.removeEventListener("change", update);
  };
}, []);
```

И заменить настройки Canvas:

```tsx
dpr={mobile ? [1, 1.25] : [1, 1.65]}
```

В `StudioLighting` можно передавать параметр качества:

```tsx
export default function StudioLighting({
  mobile = false
}: {
  mobile?: boolean;
}) {
```

Далее использовать:

```tsx
<Environment
  resolution={mobile ? 128 : 256}
  frames={1}
  background={false}
>
```

Для теней:

```tsx
shadow-mapSize-width={mobile ? 512 : 1024}
shadow-mapSize-height={mobile ? 512 : 1024}
```

Вызов:

```tsx
<StudioLighting mobile={mobile} />
```

Самая важная следующая оптимизация — вынести расчёт физической траектории рулетки из `useMemo` в Web Worker. В текущей реализации физика предварительно рассчитывается синхронно и при большом количестве контактов может вызвать кратковременную задержку основного потока. До замеров на целевом оборудовании обещать стабильные 60 FPS было бы некорректно.

---

# 18. Финальный чеклист Агентов 1–5

## Реализованные изменения в предоставленном коде

| Требование | Состояние |
|---|---|
| Реальные rigid-body столкновения Dice | Добавлены |
| Физические отскоки Dice | Добавлены |
| Согласование граней с сервером | Добавлено |
| Процедурные древесные волокна | Добавлены |
| BumpMap дерева | Добавлена |
| RoughnessMap дерева | Добавлена |
| Лакированный обод | Добавлен |
| Физическая сфера рулетки | Добавлена |
| Коллайдеры перегородок | Добавлены |
| Коллайдеры дефлекторов | Добавлены |
| Затухание скорости шарика | Добавлено |
| Привязка к серверному сектору | Добавлена |
| Вспышка Mines | Добавлена |
| Частицы Mines | Добавлены |
| Последовательное раскрытие мин | Добавлено |
| Объёмные кристаллы | Добавлены |
| Новая модель ракеты | Добавлена |
| Процедурное освещение | Добавлено |
| Мультиставки рулетки | Добавлены |
| Суммирование пересекающихся выплат | Добавлено |
| Удаление фишек | Добавлено |
| Отмена действий | Добавлена |
| Удвоение раскладки | Добавлено |
| Отложенная презентация результатов | Добавлена |
| Тестирование физики | Написаны тесты |
| Playwright E2E | Написаны сценарии |
| Версионируемая миграция SQLite | Добавлена |
| GitHub Actions | Добавлена конфигурация |
| Мобильные настройки графики | Добавлены |

## Что требует реального исполнения и проверки

| Проверка | Фактический статус |
|---|---|
| Загрузка npm-пакетов | Не выполнялась |
| Генерация `package-lock.json` | Не выполнялась |
| Проверка peer dependencies | Не выполнялась |
| `prisma validate` | Не выполнялась |
| `prisma migrate deploy` | Не выполнялась |
| `tsc --noEmit` | Не выполнялась |
| Unit-тесты | Не запускались |
| Физические тесты | Не запускались |
| Playwright Desktop | Не запускался |
| Playwright Mobile | Не запускался |
| Production build | Не выполнялся |
| Измерение FPS | Не проводилось |
| Визуальная приёмка 3D | Не проводилась |

---

# 19. Запуск NEON ORBIT 2.0

После применения изменений к предыдущему проекту.

### Первый запуск

```bash
npm run setup && npm run dev
```

### Запуск с установкой браузерного тестирования

```bash
npm run setup:qa
```

### Полная автоматизированная проверка

```bash
npm run check:full
```

### Только физические симуляции

```bash
npm run test:physics
```

### Браузерное тестирование в интерактивном режиме

```bash
npm run test:e2e:ui
```

### Просмотр отчёта тестирования

```bash
npm run test:report
```

### Production

```bash
npm run build && npm start
```

### Адрес приложения

```text
http://127.0.0.1:3000
```

### Адрес тестового сервера

```text
http://127.0.0.1:3100
```

---

**Итог:** вторая итерация существенно перерабатывает физику, материалы, модели, игровую логику и тестовую инфраструктуру. Это набор исходных файлов и изменений относительно первой версии, а не уже собранный и проверенный архив. Полную готовность к запуску, устойчивость физических симуляций и визуальный уровень AAA можно подтвердить только после сборки, прохождения тестов и просмотра отрендеренных сцен.