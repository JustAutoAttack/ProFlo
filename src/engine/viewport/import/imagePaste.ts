import { useCanvasStore } from "@/stores/canvas/canvas";
import { cursor } from "@/stores/canvas/cursor";

type Handler = (paths: string[]) => Promise<void>;

const handlers = new Map<string, Handler>();

/** Each mounted canvas registers its own. Returns the cleanup. */
export function setImagePaste(canvasId: string, handler: Handler) {
  handlers.set(canvasId, handler);
  return () => {
    if (handlers.get(canvasId) === handler) handlers.delete(canvasId);
  };
}

/**
 * Imports into the canvas under the pointer, else the active one.
 * Returns false if no canvas is mounted to receive them.
 */
export async function pasteImagePaths(paths: string[]): Promise<boolean> {
  const handler =
    handlers.get(cursor.canvas ?? "") ??
    handlers.get(useCanvasStore.getState().active);
  if (!handler) return false;
  await handler(paths);
  return true;
}
