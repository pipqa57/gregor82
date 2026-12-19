export interface RendererLifecycleInfo {
  id: number;
  createdAt: number;
  releasedAt: number | null;
  contextLost: boolean;
}

interface LifecycleSnapshot {
  active: number;
  created: number;
  released: number;
  records: RendererLifecycleInfo[];
}

declare global {
  interface Window {
    __ORBIT_RENDERERS__?: () =>
      LifecycleSnapshot;
  }
}

let sequence = 0;

let created = 0;

let released = 0;

const records = new Map<
  number,
  RendererLifecycleInfo
>();

function snapshot(): LifecycleSnapshot {
  return {
    active: Array.from(
      records.values(),
    ).filter(
      (record) =>
        record.releasedAt === null,
    ).length,

    created,

    released,

    records: Array.from(
      records.values(),
      (record) => ({ ...record }),
    ),
  };
}

function trimRecords(): void {
  if (records.size <= 100) {
    return;
  }

  for (const [id, record] of records) {
    if (
      record.releasedAt !== null &&
      records.size > 100
    ) {
      records.delete(id);
    }
  }
}

export function registerRendererLifecycle(
  canvas: HTMLCanvasElement,
): () => void {
  const enabled =
    process.env.NODE_ENV !== "production" ||
    process.env.NEXT_PUBLIC_QA === "true";

  if (!enabled) {
    return () => {};
  }

  const id = ++sequence;

  const record: RendererLifecycleInfo = {
    id,

    createdAt: performance.now(),

    releasedAt: null,

    contextLost: false,
  };

  records.set(id, record);

  created++;

  trimRecords();

  window.__ORBIT_RENDERERS__ = snapshot;

  function handleLost(): void {
    record.contextLost = true;
  }

  function handleRestored(): void {
    record.contextLost = false;
  }

  canvas.addEventListener(
    "webglcontextlost",
    handleLost,
  );

  canvas.addEventListener(
    "webglcontextrestored",
    handleRestored,
  );

  let disposed = false;

  return () => {
    if (disposed) {
      return;
    }

    disposed = true;

    canvas.removeEventListener(
      "webglcontextlost",
      handleLost,
    );

    canvas.removeEventListener(
      "webglcontextrestored",
      handleRestored,
    );

    record.releasedAt = performance.now();

    released++;

    trimRecords();
  };
}
