/** What a canvas lets quick slots do on it. Each mounted canvas registers its own. */
export type CanvasHandle = {
  /** Creates an object at a screen point, or at the canvas centre when the point is null. */
  createAt: (
    kind: "text" | "space",
    client: { x: number; y: number } | null,
  ) => void;
  setZoomPercent: (percent: number) => void;
};

const handles = new Map<string, CanvasHandle>();

export function registerCanvasHandle(id: string, handle: CanvasHandle) {
  handles.set(id, handle);
  return () => {
    if (handles.get(id) === handle) handles.delete(id);
  };
}

export function getCanvasHandle(id: string): CanvasHandle | undefined {
  return handles.get(id);
}
