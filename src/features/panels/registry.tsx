import type { ReactNode } from "react";
import { Layers3, Library, SlidersHorizontal } from "lucide-react";
import type { DockviewApi } from "dockview-react";
import { loadJson, saveJson } from "@/stores/persisted";
import { IS_MAIN, scoped } from "@/ipc/windowLabel";
import type { DockviewGroupPanel, DockviewTheme } from "dockview-react";

export type PanelId = "canvas" | "library" | "details";

type PanelDef = {
  title: string;
  icon: ReactNode;
  /** Which side of the canvas it first opens on. */
  side?: "left" | "right";
  width?: number;
  /** A fixed panel has no close button. */
  fixed?: boolean;
};

/** Every dockable panel. A new panel is one entry here and one component in panels.tsx. */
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
};

export const PANEL_IDS = Object.keys(PANELS) as PanelId[];

/** "canvas-2" is a second canvas: the panel kind is the id without its number. */
export function baseId(id: string): PanelId {
  return id.replace(/-\d+$/, "") as PanelId;
}

/**
 * The width to ask for when a panel joins an existing dock. Dockview resizes the dock to
 * whatever is asked, so ask only when the panel needs more room than the dock has.
 */
export function widthWithin(
  current: number,
  wanted: number | undefined,
): number | undefined {
  return wanted !== undefined && wanted > current ? wanted : undefined;
}

/** Opens a panel, or brings it forward if it is already open. */
export function openPanel(api: DockviewApi, id: PanelId) {
  const existing = api.getPanel(id);
  if (existing) {
    existing.api.setActive();
    return;
  }
  const def = PANELS[id];
  api.addPanel({
    id,
    component: id,
    title: def.title,
    tabComponent: def.fixed ? "fixed" : undefined,
    renderer: id === "canvas" ? "always" : undefined,
    initialWidth: def.width,
    position:
      def.side && api.getPanel("canvas")
        ? { referencePanel: "canvas", direction: def.side }
        : undefined,
  });
}

/** Opens one more canvas beside the first and returns its id. */
export function openCanvas(
  api: DockviewApi,
  group?: DockviewGroupPanel,
): string {
  let n = 2;
  while (api.getPanel(`canvas-${n}`)) n++;
  const id = `canvas-${n}`;
  const reference = api.getPanel("canvas") ?? api.panels[0];
  api.addPanel({
    id,
    component: "canvas",
    title: `Canvas ${n}`,
    renderer: "always",
    position: group
      ? { referenceGroup: group, direction: "within" }
      : reference
        ? { referencePanel: reference.id, direction: "right" }
        : undefined,
  });
  return id;
}

/**
 * Opens one more panel of a kind (canvas, library or details) and returns its id.
 * With a group it becomes a tab there. Otherwise a library or details is split
 * below the first one of its kind, or opens on its usual side.
 */
export function openNewPanel(
  api: DockviewApi,
  kind: PanelId,
  group?: DockviewGroupPanel,
): string {
  if (kind === "canvas") return openCanvas(api, group);
  const def = PANELS[kind];
  // The first one keeps the plain id and name; later ones are numbered
  let n = 1;
  while (api.getPanel(n === 1 ? kind : `${kind}-${n}`)) n++;
  const id = n === 1 ? kind : `${kind}-${n}`;
  const sibling = api.getPanel(kind);
  api.addPanel({
    id,
    component: kind,
    title: n === 1 ? def.title : `${def.title} ${n}`,
    initialWidth: group ? widthWithin(group.api.width, def.width) : def.width,
    position: group
      ? { referenceGroup: group, direction: "within" }
      : sibling
        ? { referenceGroup: sibling.group, direction: "below" }
        : def.side && api.getPanel("canvas")
          ? { referencePanel: "canvas", direction: def.side }
          : undefined,
  });
  return id;
}

export function closePanel(api: DockviewApi, id: PanelId) {
  api.getPanel(id)?.api.close();
}

const LAYOUT_KEY = "ui.dock-layout";

export function loadLayout(): Promise<unknown> {
  return loadJson(
    scoped(LAYOUT_KEY),
    IS_MAIN ? "proflo-dock-layout" : undefined,
  );
}

export function saveLayout(api: DockviewApi) {
  saveJson(scoped(LAYOUT_KEY), api.toJSON());
}

/** Puts a panel into a given dock as a tab: opens it, or moves it here if it is open elsewhere. */
export function openPanelIn(
  api: DockviewApi,
  id: PanelId,
  group: DockviewGroupPanel,
) {
  const existing = api.getPanel(id);
  if (existing) {
    existing.api.moveTo({ group });
    existing.api.setActive();
    return;
  }
  const def = PANELS[id];
  api.addPanel({
    id,
    component: id,
    title: def.title,
    tabComponent: def.fixed ? "fixed" : undefined,
    initialWidth: widthWithin(group.api.width, def.width),
    position: { referenceGroup: group, direction: "within" },
  });
}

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
