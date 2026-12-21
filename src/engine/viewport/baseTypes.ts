import type { useViewportSelection } from "./hooks/useViewportSelection";
import type { useViewport } from "./useViewport";
import type { useInteractionState } from "./hooks/useInteractionState";

export type ViewportCore = ReturnType<typeof useViewport>;
export type ViewportSelection = ReturnType<typeof useViewportSelection>;
export type ViewportInteraction = ReturnType<typeof useInteractionState>;

/** Camera, selection and pointer state: what every other canvas hook builds on. */
export type ViewportBase = ViewportCore &
  ViewportSelection &
  ViewportInteraction;
