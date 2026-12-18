import {
  access,
  readFile,
} from "node:fs/promises";

import path from "node:path";

import { createRequire } from "node:module";

import { fileURLToPath } from "node:url";

const root = fileURLToPath(
  new URL("../", import.meta.url),
);

const webRequire = createRequire(
  path.join(root, "apps/web/package.json"),
);

const serverRequire = createRequire(
  path.join(root, "apps/server/package.json"),
);

let failures = 0;

function success(message) {
  console.log(`  ✓ ${message}`);
}

function failure(message) {
  failures++;

  console.error(`  ✗ ${message}`);
}

async function checkFile(relative) {
  try {
    await access(
      path.join(root, relative),
    );

    success(relative);
  } catch {
    failure(`Отсутствует ${relative}`);
  }
}

function checkDependency(resolve, name) {
  try {
    resolve.resolve(name);

    success(name);
  } catch {
    failure(`Не разрешается пакет ${name}`);
  }
}

console.log("\nNEON ORBIT — Environment Doctor\n");

console.log("Node.js:", process.version);

console.log("Платформа:", process.platform);

console.log("\nФайлы:");

const requiredFiles = [
  ".env",

  "package.json",

  "apps/web/package.json",

  "apps/server/package.json",

  "packages/shared/package.json",

  "apps/server/prisma/schema.prisma",

  "apps/server/prisma/migrations/migration_lock.toml",

  "apps/server/prisma/migrations/20260101000000_initial/migration.sql",

  "apps/web/app/page.tsx",

  "apps/web/components/games/GameModules.tsx",

  "apps/web/components/games/crash/CrashGame.tsx",

  "apps/web/components/games/roulette/RouletteGame.tsx",

  "apps/web/components/games/plinko/PlinkoGame.tsx",

  "apps/web/components/games/mines/MinesGame.tsx",

  "apps/web/components/games/wheel/WheelGame.tsx",

  "apps/web/components/games/dice/DiceGame.tsx",

  "apps/web/components/games/dice/physics.worker.ts",

  "apps/web/components/games/roulette/simulation.worker.ts",
];

for (const filename of requiredFiles) {
  await checkFile(filename);
}

console.log("\nFrontend:");

for (const dependency of [
  "react",
  "react-dom",
  "next",
  "three",
  "cannon-es",
  "@react-three/fiber",
  "@react-three/drei",
  "@react-three/postprocessing",
  "postprocessing",
  "zustand",
  "framer-motion",
  "socket.io-client",
]) {
  checkDependency(webRequire, dependency);
}

console.log("\nBackend:");

for (const dependency of [
  "fastify",
  "socket.io",
  "@prisma/client",
  "tsx",
  "zod",
]) {
  checkDependency(serverRequire, dependency);
}

try {
  const environment = await readFile(
    path.join(root, ".env"),
    "utf8",
  );

  if (
    !/^DATABASE_URL\s*=/m.test(environment)
  ) {
    failure("Не определён DATABASE_URL");
  } else {
    success("DATABASE_URL определён");
  }
} catch {
  failure("Не удалось прочитать .env");
}

console.log("");

if (failures > 0) {
  console.error(
    `Обнаружено проблем: ${failures}`,
  );

  process.exitCode = 1;
} else {
  console.log(
    "Базовая диагностика завершена без ошибок.",
  );
}
