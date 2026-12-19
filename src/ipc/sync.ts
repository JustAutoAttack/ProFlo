import { emit, listen } from ".";

/** Another window changed the library. `source` is that window's label. */
export function onLibraryChanged(
  callback: (source: string) => void,
): Promise<() => void> {
  return listen<string>("library-changed", (event) => callback(event.payload));
}

/** Tells the other windows that this one changed the library. */
export function announceLibraryChanged(source: string): Promise<void> {
  return emit("library-changed", source);
}
