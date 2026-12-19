import {
  createHash,
} from "node:crypto";

import {
  mkdir,
  readFile,
  readdir,
  writeFile,
} from "node:fs/promises";

import {
  resolve,
  relative,
  dirname,
  sep,
} from "node:path";

const root = process.cwd();

const manifestPath = resolve(
  root,
  "qa/roulette-protected.json",
);

const protectedLocations = [
  "apps/web/components/games/roulette",
  "packages/shared/src/math/roulette.ts",
];

async function collect(path) {
  const absolute = resolve(root, path);

  let entries;

  try {
    entries = await readdir(absolute, {
      withFileTypes: true,
    });
  } catch (error) {
    if (error.code === "ENOTDIR") {
      return [absolute];
    }

    throw error;
  }

  const files = [];

  for (const entry of entries) {
    const child = resolve(
      absolute,
      entry.name,
    );

    if (entry.isDirectory()) {
      files.push(
        ...(await collect(
          relative(root, child),
        )),
      );
    } else if (entry.isFile()) {
      files.push(child);
    }
  }

  return files;
}

async function createManifest() {
  const files = [];

  for (const location of protectedLocations) {
    files.push(
      ...(await collect(location)),
    );
  }

  files.sort();

  const result = {};

  for (const file of files) {
    const bytes = await readFile(file);

    const hash = createHash("sha256")
      .update(bytes)
      .digest("hex");

    const name = relative(root, file)
      .split(sep)
      .join("/");

    result[name] = hash;
  }

  return result;
}

const mode = process.argv[2];

if (mode === "--capture") {
  const current = await createManifest();

  await mkdir(
    dirname(manifestPath),
    { recursive: true },
  );

  await writeFile(
    manifestPath,
    JSON.stringify(current, null, 2) + "\n",
  );

  console.log(
    `[Roulette] Baseline captured: ${
      Object.keys(current).length
    } files.`,
  );
} else if (mode === "--check") {
  const baseline = JSON.parse(
    await readFile(
      manifestPath,
      "utf8",
    ),
  );

  const current = await createManifest();

  const names = new Set([
    ...Object.keys(baseline),
    ...Object.keys(current),
  ]);

  const changed = [];

  for (const name of names) {
    if (baseline[name] !== current[name]) {
      changed.push(name);
    }
  }

  if (changed.length > 0) {
    console.error(
      "[Roulette] Protected files changed:",
    );

    for (const name of changed) {
      console.error(`  - ${name}`);
    }

    process.exitCode = 1;
  } else {
    console.log(
      "[Roulette] Protected files unchanged.",
    );
  }
} else {
  console.error(
    "Usage: node scripts/roulette-protection.mjs " +
      "--capture | --check",
  );

  process.exitCode = 1;
}
