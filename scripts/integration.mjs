import { spawn } from "node:child_process";

const npm =
  process.platform === "win32"
    ? "npm.cmd"
    : "npm";

const server = spawn(
  process.execPath,
  ["scripts/qa-server.mjs"],
  {
    stdio: "inherit",
  },
);

let serverExited = false;

server.once("exit", () => {
  serverExited = true;
});

async function waitForServer() {
  const deadline = Date.now() + 60000;

  while (Date.now() < deadline) {
    if (serverExited) {
      throw new Error(
        "Тестовый сервер остановлен",
      );
    }

    try {
      const response = await fetch(
        "http://127.0.0.1:4100/api/health",
        {
          signal: AbortSignal.timeout(1500),
        },
      );

      if (response.ok) {
        return;
      }
    } catch {
      await new Promise((resolve) =>
        setTimeout(resolve, 350),
      );
    }
  }

  throw new Error(
    "Тестовый сервер не запустился",
  );
}

async function runTests() {
  return new Promise((resolve, reject) => {
    const tests = spawn(
      npm,
      [
        "exec",
        "--",
        "vitest",
        "run",
        "--config",
        "vitest.integration.config.ts",
      ],
      {
        stdio: "inherit",

        shell: process.platform === "win32",
      },
    );

    tests.once("error", reject);

    tests.once("exit", (code) => {
      resolve(code ?? 1);
    });
  });
}

async function stopServer() {
  if (serverExited) return;

  await new Promise((resolve) => {
    const timeout = setTimeout(() => {
      server.kill("SIGKILL");
    }, 8000);

    server.once("exit", () => {
      clearTimeout(timeout);

      resolve();
    });

    server.kill("SIGTERM");
  });
}

try {
  await waitForServer();

  process.exitCode = await runTests();
} catch (error) {
  console.error(error);

  process.exitCode = 1;
} finally {
  await stopServer();
}
