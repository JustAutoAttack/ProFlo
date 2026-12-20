// Logic only. No components here: see ui.ts.
export {
  COLLAPSED_SIZE,
  OPEN_MAX,
  OPEN_MIN,
} from "./dock/collapse/collapseConstants";
export { useCollapseStore } from "./dock/collapse/collapseStore";
export { applyCollapse, toggleCollapse } from "./dock/collapse/applyCollapse";
export { useGroupCollapsed } from "./dock/collapse/useGroupCollapsed";
export { currentDock, setDockGetter } from "./dock/dockAccess";
export { DOCK_EDGES, PROFLO_THEME } from "./dock/dockConfig";
export { useAppDock, type NewPanelKind } from "./dock/useAppDock";

export {
  closePanel,
  openCanvas,
  openNewPanel,
  openPanel,
  openPanelIn,
  widthWithin,
} from "./panels/panelActions";
export { PANELS, PANEL_IDS, baseId, type PanelId } from "./panels/panelDefs";
export { loadLayout, saveLayout } from "./panels/layoutPersistence";

export { layoutState } from "./layouts/layoutState";
export { layoutSignature } from "./layouts/layoutSignature";
export { MAX_NAME, useLayoutsStore } from "./layouts/layoutsStore";
export { resetDockLayout, setResetHandler } from "./layouts/resetLayout";
export type { SavedLayout } from "./layouts/types";

export { enterNewProject } from "./viewports/newProject";
export {
  openInNewViewport,
  setOpenViewportHandler,
} from "./viewports/openViewport";
export { pathToSpace } from "./viewports/pathToSpace";
