let tail: Promise<void> = Promise.resolve();

export function serialized<T>(
  task: () => Promise<T>
): Promise<T> {
  const current = tail.then(
    task,
    task
  );

  tail = current.then(
    () => undefined,
    () => undefined
  );

  return current;
}

export function drainQueue(): Promise<void> {
  return tail;
}
