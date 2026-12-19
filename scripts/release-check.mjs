import {
  spawn,
} from "node:child_process";

import {
  mkdir,
  writeFile,
} from "node:fs/promises";

import {
  createWriteStream,
} from "node:fs";

import {
  resolve,
} from "node:path";

import {
  performance,
} from "node:perf_hooks";

const root = process.cwd();

const reports = resolve(
  root,
  "qa/reports",
);

const logs = resolve(
  reports,
  "logs",
);

await mkdir(logs, {
  recursive: true,
});

const isWindows =
  process.platform === "win32";

const npm = isWindows
  ? "npm.cmd"
  : "npm";

const npx = isWindows
  ? "npx.cmd"
  : "npx";

const node = process.execPath;

const steps = [
  {
    id: "doctor",

    command: node,

    args: [
      "scripts/doctor.mjs",
    ],
  },

  {
    id: "roulette-protection",

    command: node,

    args: [
      "scripts/roulette-protection.mjs",
      "--check",
    ],
  },

  {
    id: "prisma-validate",

    command: npm,

    args: [
      "run",
      "db:validate",
    ],
  },

  {
    id: "prisma-generate",

    command: npm,

    args: [
      "run",
      "db:generate",
    ],
  },

  {
    id: "typescript-root",

    command: npx,

    args: [
      "--no-install",
      "tsc",
      "--noEmit",
      "--pretty",
      "false",
    ],
  },

  {
    id: "typescript-shared",

    command: npm,

    args: [
      "run",
      "typecheck",
      "--workspace=@orbit/shared",
    ],
  },

  {
    id: "typescript-server",

    command: npm,

    args: [
      "run",
      "typecheck",
      "--workspace=@orbit/server",
    ],
  },

  {
    id: "typescript-web",

    command: npm,

    args: [
      "run",
      "typecheck",
      "--workspace=@orbit/web",
    ],
  },

  {
    id: "unit-and-physics",

    command: npm,

    args: [
      "run",
      "test",
    ],
  },

  {
    id: "production-build",

    command: npm,

    args: [
      "run",
      "build",
    ],
  },

  {
    id: "integration",

    command: npm,

    args: [
      "run",
      "test:integration",
    ],
  },

  {
    id: "playwright",

    command: npm,

    args: [
      "run",
      "test:e2e",
    ],
  },
];

const report = {
  project: "NEON ORBIT",

  version: "4.0.0",

  node: process.version,

  platform: process.platform,

  startedAt: new Date().toISOString(),

  finishedAt: null,

  passed: false,

  failedStep: null,

  steps: [],
};

async function saveReport() {
  await writeFile(
    resolve(
      reports,
      "release-report.json",
    ),

    JSON.stringify(report, null, 2) + "\n",
  );
}

async function execute(step) {
  const started = performance.now();

  const logPath = resolve(
    logs,
    `${step.id}.log`,
  );

  const log = createWriteStream(
    logPath,
    {
      flags: "w",
    },
  );

  console.log("\n");

  console.log(
    "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",
  );

  console.log(
    `[QA] ${step.id}`,
  );

  console.log(
    `$ ${step.command} ${step.args.join(" ")}`,
  );

  console.log(
    "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",
  );

  const result = await new Promise((resolveResult) => {
    let settled = false;

    function finish(code, error = null) {
      if (settled) {
        return;
      }

      settled = true;

      resolveResult({
        code,
        error,
      });
    }

    const useShell =
      isWindows &&
      step.command.endsWith(".cmd");

    const child = spawn(
      step.command,
      step.args,
      {
        cwd: root,

        env: {
          ...process.env,

          CI: "true",

          NEXT_TELEMETRY_DISABLED: "1",
        },

        stdio: [
          "ignore",
          "pipe",
          "pipe",
        ],

        shell: useShell,

        windowsHide: true,
      },
    );

    child.stdout.on(
      "data",
      (chunk) => {
        process.stdout.write(chunk);

        log.write(chunk);
      },
    );

    child.stderr.on(
      "data",
      (chunk) => {
        process.stderr.write(chunk);

        log.write(chunk);
      },
    );

    child.once(
      "error",
      (error) => {
        log.write(
          `${error.stack ?? error.message}\n`,
        );

        finish(
          1,
          error.message,
        );
      },
    );

    child.once(
      "close",
      (code, signal) => {
        finish(
          code ?? 1,

          signal
            ? `Terminated by ${signal}`
            : null,
        );
      },
    );
  });

  await new Promise((resolveClose) => {
    log.end(resolveClose);
  });

  return {
    id: step.id,

    exitCode: result.code,

    passed: result.code === 0,

    durationMs: Math.round(
      performance.now() - started,
    ),

    log: `logs/${step.id}.log`,

    error: result.error,
  };
}

for (const step of steps) {
  const result = await execute(step);

  report.steps.push(result);

  await saveReport();

  if (!result.passed) {
    report.failedStep = step.id;

    report.finishedAt =
      new Date().toISOString();

    await saveReport();

    console.error("\n");

    console.error(
      `[QA] FAILED: ${step.id}`,
    );

    console.error(
      `[QA] Log: qa/reports/${result.log}`,
    );

    process.exitCode = 1;

    break;
  }

  console.log(
    `[QA] PASSED: ${step.id} ` +
    `(${result.durationMs} ms)`,
  );
}

if (
  report.steps.length === steps.length &&
  report.steps.every(
    (step) => step.passed,
  )
) {
  report.passed = true;

  report.finishedAt =
    new Date().toISOString();

  await saveReport();

  console.log("\n");

  console.log(
    "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",
  );

  console.log(
    "NEON ORBIT 4.0 — AUTOMATED QA PASSED",
  );

  console.log(
    "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",
  );
}
