import {
  mkdtemp,
  rm,
} from "node:fs/promises";

import os from "node:os";

import path from "node:path";

import {
  fileURLToPath,
  pathToFileURL,
} from "node:url";

import { spawn } from "node:child_process";

const root = fileURLToPath(
  new URL("../", import.meta.url),
);

const temporary = await mkdtemp(
  path.join(os.tmpdir(), "neon-orbit-qa-"),
);

const database = path.join(
  temporary,
  "integration.db",
);

const environment = {
  ...process.env,

  NODE_ENV: "test",

  DATABASE_URL:
    pathToFileURL(database).href,

  SERVER_HOST: "127.0.0.1",

  SERVER_PORT:
    process.env.QA_SERVER_PORT ?? "4100",

  WEB_ORIGIN:
    process.env.QA_WEB_ORIGIN ??
    "http://127.0.0.1:3100",

  BOTS_ENABLED: "false",

  CRASH_WAIT_MS: "5000",

  CRASH_END_MS: "2500",

  RATE_LIMIT_PER_SECOND: "100",
};

const npm = process.platform === "win32"
  ? "npm.cmd"
  : "npm";

let server = null;

let closing = false;

function execute(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: root,

      env: environment,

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
          `${command} завершился с кодом ${code}`,
        ),
      );
    });
  });
}

async function cleanup() {
  await rm(temporary, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 150,
  });
}

async function shutdown(code = 0) {
  if (closing) return;

  closing = true;

  if (server && server.exitCode === null) {
    await new Promise((resolve) => {
      const timer = setTimeout(() => {
        server.kill("SIGKILL");
      }, 4000);

      server.once("exit", () => {
        clearTimeout(timer);

        resolve();
      });

      server.kill("SIGTERM");
    });
  }

  await cleanup();

  process.exit(code);
}

process.once("SIGINT", () => {
  void shutdown();
});

process.once("SIGTERM", () => {
  void shutdown();
});

try {
  console.log("[QA] Изолированная БД:", database);

  await execute(npm, [
    "run",
    "db:deploy",
  ]);

  server = spawn(
    process.execPath,
    [
      "--import",
      "tsx",
      "src/index.ts",
    ],
    {
      cwd: path.join(root, "apps/server"),

      env: environment,

      stdio: "inherit",
    },
  );

  server.once("error", (error) => {
    console.error(error);

    void shutdown(1);
  });

  server.once("exit", (code) => {
    if (!closing) {
      void shutdown(code ?? 1);
    }
  });
} catch (error) {
  console.error(error);

  await shutdown(1);
}
