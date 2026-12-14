/**
 * Reuse one async result for a fixed time, per server instance.
 *
 * Callers that arrive while a run is in flight share it. Age counts from the start of the
 * run, so a slow run does not extend its own lifetime. A rejected run is dropped and the
 * next caller starts a new one.
 */
export type TimedMemo<Value> = {
  read: (load: () => Promise<Value>) => Promise<Value>;
  reset: () => void;
};

export function createTimedMemo<Value>(
  maxAgeMs: number,
  now: () => number = () => performance.now(),
): TimedMemo<Value> {
  let held: { value: Promise<Value>; startedAt: number; pending: boolean } | undefined;

  return {
    read(load) {
      if (held !== undefined && (held.pending || now() - held.startedAt < maxAgeMs)) return held.value;

      const entry = { value: undefined as unknown as Promise<Value>, startedAt: now(), pending: true };
      entry.value = (async () => load())().then(
        (value) => { entry.pending = false; return value; },
        (error: unknown) => {
          entry.pending = false;
          // A late failure must not drop a newer run that replaced this one.
          if (held === entry) held = undefined;
          throw error;
        },
      );
      held = entry;
      return entry.value;
    },
    reset() { held = undefined; },
  };
}
