export interface PendingCommandRecord {
  requestId: string;
  createdAt: number;
  attempts: number;
}

const unresolved = new Map<
  string,
  PendingCommandRecord
>();

const listeners = new Set<() => void>();

function publish(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function markUnresolvedCommand(
  requestId: string,
): void {
  const existing = unresolved.get(requestId);

  unresolved.set(requestId, {
    requestId,

    createdAt:
      existing?.createdAt ??
      Date.now(),

    attempts:
      (existing?.attempts ?? 0) + 1,
  });

  publish();
}

export function resolveUncertainCommand(
  requestId: string,
): void {
  if (unresolved.delete(requestId)) {
    publish();
  }
}

export function unresolvedCommandCount(): number {
  return unresolved.size;
}

export function hasUncertainCommands(): boolean {
  return unresolved.size > 0;
}

export function subscribeCommandRecovery(
  listener: () => void,
): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}
