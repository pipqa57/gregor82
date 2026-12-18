import type { PresentationJob } from "./timeline";

interface VisualGate {
  id: string;

  endsAt: number;
  expiresAt: number;

  acknowledged: boolean;
}

const gates = new Map<string, VisualGate>();

const MAXIMUM_VISUAL_DELAY = 900;

export function registerVisualGate(
  job: PresentationJob,
): void {
  const current = gates.get(job.id);

  if (
    current &&
    current.endsAt === job.endsAt
  ) {
    return;
  }

  gates.set(job.id, {
    id: job.id,

    endsAt: job.endsAt,

    expiresAt:
      job.endsAt + MAXIMUM_VISUAL_DELAY,

    acknowledged: false,
  });
}

export function acknowledgeVisualGate(
  id: string,
): void {
  const gate = gates.get(id);

  if (!gate) return;

  gate.acknowledged = true;
}

export function releaseVisualGate(
  id: string,
): void {
  gates.delete(id);
}

export function canPublishPresentation(
  job: PresentationJob,
  now: number,
): boolean {
  if (now < job.endsAt) {
    return false;
  }

  const gate = gates.get(job.id);

  if (!gate) {
    return true;
  }

  const hidden =
    typeof document !== "undefined" &&
    document.visibilityState === "hidden";

  const expired = now >= gate.expiresAt;

  if (
    gate.acknowledged ||
    hidden ||
    expired
  ) {
    gates.delete(job.id);

    return true;
  }

  return false;
}

export function cleanupVisualGates(
  activeIds: ReadonlySet<string>,
): void {
  for (const id of gates.keys()) {
    if (!activeIds.has(id)) {
      gates.delete(id);
    }
  }
}

export function resetVisualGates(): void {
  gates.clear();
}

export function visualGateCount(): number {
  return gates.size;
}
