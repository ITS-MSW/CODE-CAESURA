/**
 * The mock backend: a typed collection kept in localStorage, so changes
 * survive a reload, with a short delay on every call so screens show their
 * loading states. A real backend replaces a feature's mock service, never
 * this file's callers. See docs/mocks.md.
 */

const DELAY = { max: 420, min: 140 };

/** Waits like a network call would. */
export function latency(): Promise<void> {
  const ms = DELAY.min + Math.random() * (DELAY.max - DELAY.min);
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const canStore = () => typeof window !== "undefined" && "localStorage" in window;

export interface MockStore<T> {
  read(): T;
  write(next: T): void;
  update(change: (current: T) => T): T;
  reset(): void;
}

/** One stored value, seeded on first read and namespaced by `key`. */
export function createMockStore<T>(key: string, seed: () => T): MockStore<T> {
  const storageKey = `caesura:${key}`;
  let memory: T | undefined;
  const read = (): T => {
    if (memory !== undefined) return memory;
    if (canStore()) {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        try {
          memory = JSON.parse(saved) as T;
          return memory;
        } catch {
          window.localStorage.removeItem(storageKey);
        }
      }
    }
    memory = seed();
    return memory;
  };
  const write = (next: T) => {
    memory = next;
    if (canStore()) window.localStorage.setItem(storageKey, JSON.stringify(next));
  };
  return {
    read,
    reset: () => {
      memory = undefined;
      if (canStore()) window.localStorage.removeItem(storageKey);
    },
    update: (change) => {
      const next = change(read());
      write(next);
      return next;
    },
    write,
  };
}

/** Clears every mock store, for a fresh demo. */
export function resetAllMocks() {
  if (typeof window === "undefined") return;
  for (const key of Object.keys(window.localStorage)) {
    if (key.startsWith("caesura:")) window.localStorage.removeItem(key);
  }
}
