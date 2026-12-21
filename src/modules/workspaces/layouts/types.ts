import type { CollapsedMap } from "../dock/collapse/collapseStore";

/** One saved arrangement: the dock, and which docks were collapsed in it. */
export type SavedLayout = {
  dock: unknown;
  collapsed: CollapsedMap;
  savedAt: number;
};
