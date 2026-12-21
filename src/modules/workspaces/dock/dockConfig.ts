import type { DockviewTheme } from "dockview-react";

/** Dropping on the outer edge of the window: a deep zone to aim at, and a deep slot to land in. */
export const DOCK_EDGES = {
  size: { type: "percentage", value: 25 },
  activationSize: { type: "pixels", value: 14 },
} as const;

/** The look of the dock. The gap is Dockview's own, so drop slots are measured against what you see. */
export const PROFLO_THEME: DockviewTheme = {
  name: "proflo",
  className: "dockview-theme-proflo",
  gap: 6,
};
