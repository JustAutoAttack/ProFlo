import type { DockviewApi, DockviewGroupPanel } from "dockview-react";
import { PANELS, baseId, type PanelId } from "./panelDefs";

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

function anyCanvas(api: DockviewApi) {
  return api.panels.find((panel) => baseId(panel.id) === "canvas");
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
    initialHeight: def.height,
    position:
      def.side && anyCanvas(api)
        ? { referencePanel: anyCanvas(api)!.id, direction: def.side }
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
 * Opens one more panel of a kind (canvas, library, details or content) and returns its id.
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
    initialHeight: group ? undefined : def.height,
    position: group
      ? { referenceGroup: group, direction: "within" }
      : sibling
        ? { referenceGroup: sibling.group, direction: "below" }
        : def.side && anyCanvas(api)
          ? { referencePanel: anyCanvas(api)!.id, direction: def.side }
          : undefined,
  });
  return id;
}

export function closePanel(api: DockviewApi, id: PanelId) {
  api.getPanel(id)?.api.close();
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
