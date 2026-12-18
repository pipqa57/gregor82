import {
  access,
  copyFile,
  mkdir,
} from "node:fs/promises";

import { spawn } from "node:child_process";

import path from "node:path";

import { fileURLToPath } from "node:url";

const root = fileURLToPath(
  new URL("../", import.meta.url),
);

process.chdir(root);

const npm = process.platform === "win32"
  ? "npm.cmd"
  : "npm";

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: root,

      env: process.env,

      stdio: "inherit",

      shell:
        process.platform === "win32" &&
        command === npm,
    });

    child.once("error", reject);

    child.once("exit", (code) => {
      if (code === 0) {
        resolve();

        return;
      }

      reject(
        new Error(
          `Ошибка команды: ${command} ${args.join(" ")}`,
        ),
      );
    });
  });
}

async function exists(filename) {
  try {
    await access(filename);

    return true;
  } catch {
    return false;
  }
}

const [major, minor] = process.versions.node
  .split(".")
  .map(Number);

if (
  major < 22 ||
  (major === 22 && minor < 12)
) {
  console.error(
    "Необходим Node.js 22.12 или новее.",
  );

  process.exit(1);
}

try {
  console.log("\nNEON ORBIT 3.0 — Installation\n");

  const env = path.join(root, ".env");

  const example = path.join(root, ".env.example");

  if (!await exists(env)) {
    await copyFile(example, env);

    console.log("[1/6] Создан .env");
  } else {
    console.log("[1/6] Используется существующий .env");
  }

  await mkdir(
    path.join(root, "apps/server/prisma"),
    {
      recursive: true,
    },
  );

  const lockfile = await exists(
    path.join(root, "package-lock.json"),
  );

  console.log("[2/6] Установка зависимостей");

  await run(npm, [
    lockfile ? "ci" : "install",
  ]);

  console.log("[3/6] Генерация Prisma Client");

  await run(npm, [
    "run",
    "db:generate",
  ]);

  console.log("[4/6] Проверка Prisma Schema");

  await run(npm, [
    "run",
    "db:validate",
  ]);

  console.log("[5/6] Применение миграций");

  await run(npm, [
    "run",
    "db:deploy",
  ]);

  console.log("[6/6] Диагностика проекта");

  await run(npm, [
    "run",
    "doctor",
  ]);

  console.log(`
NEON ORBIT 3.0

Установка завершена.

Запуск:
  npm run dev

Браузер:
  http://localhost:3000

Установка Chromium для QA:
  npm run browsers:install

Полная проверка:
  npm run check:full
`);
} catch (error) {
  console.error("\nОшибка установки:\n");

  console.error(error);

  process.exitCode = 1;
}
