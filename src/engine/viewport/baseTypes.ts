import type { useCanvasSelection } from "./hooks/useCanvasSelection";
import type { useCanvasView } from "./hooks/useCanvasView";
import type { useInteractionState } from "./hooks/useInteractionState";

export type CanvasCore = ReturnType<typeof useCanvasView>;
export type CanvasSelection = ReturnType<typeof useCanvasSelection>;
export type CanvasInteraction = ReturnType<typeof useInteractionState>;

/** Camera, selection and pointer state: what every other canvas hook builds on. */
export type CanvasBase = CanvasCore & CanvasSelection & CanvasInteraction;
