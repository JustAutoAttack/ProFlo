import type { ReactNode } from "react";
import { Images, Layers3, Library, SlidersHorizontal } from "lucide-react";

export type PanelId = "canvas" | "library" | "details" | "content";

export type PanelDef = {
  title: string;
  icon: ReactNode;
  /** Which side of the canvas it first opens on. */
  side?: "left" | "right" | "below";
  width?: number;
  height?: number;
  /** A fixed panel has no close button. */
  fixed?: boolean;
};

/** Every dockable panel. A new panel is one entry here and one component in components.ts. */
export const PANELS: Record<PanelId, PanelDef> = {
  canvas: {
    title: "Canvas",
    icon: <Layers3 className="size-4" />,
    fixed: true,
  },
  library: {
    title: "Library",
    icon: <Library className="size-4" />,
    side: "left",
    width: 260,
  },
  details: {
    title: "Details",
    icon: <SlidersHorizontal className="size-4" />,
    side: "right",
    width: 300,
  },
  content: {
    title: "Content",
    icon: <Images className="size-4" />,
    side: "below",
    height: 260,
  },
};

export const PANEL_IDS = Object.keys(PANELS) as PanelId[];

/** "canvas-2" is a second canvas: the panel kind is the id without its number. */
export function baseId(id: string): PanelId {
  return id.replace(/-\d+$/, "") as PanelId;
}
