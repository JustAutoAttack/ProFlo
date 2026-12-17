import * as ipc from "../ipc/kv";

const timers = new Map<string, number>();

/** While true, nothing is written. Used while all data is being reset. */
let frozen = false;

/** Cancels pending saves and stops new ones, so nothing is written back after a reset. */
export function freezeWrites() {
  frozen = true;
  for (const timer of timers.values()) window.clearTimeout(timer);
  timers.clear();
}

export function unfreezeWrites() {
  frozen = false;
}

/**
 * Reads a saved value. If there is none yet, takes the old local-storage copy once
 * (from before state moved into the database) and saves it under the new key.
 */
export async function loadJson(
  key: string,
  legacyKey?: string,
): Promise<unknown> {
  try {
    const text = await ipc.loadKv(key);
    if (text) return JSON.parse(text);
  } catch (error) {
    console.error(`Could not read ${key}`, error);
  }
  if (legacyKey) {
    try {
      const old = window.localStorage.getItem(legacyKey);
      if (old) {
        const value: unknown = JSON.parse(old);
        saveJson(key, value, 0);
        return value;
      }
    } catch {
      // Nothing usable in the old copy
    }
  }
  return null;
}

/** Saves a value after a short pause, so a burst of changes is one write. */
export function saveJson(key: string, value: unknown, delay = 300) {
  if (frozen) return;
  window.clearTimeout(timers.get(key));
  timers.set(
    key,
    window.setTimeout(() => {
      timers.delete(key);
      if (frozen) return;
      ipc
        .saveKv(key, JSON.stringify(value))
        .catch((error) => console.error(`Could not save ${key}`, error));
    }, delay),
  );
}
