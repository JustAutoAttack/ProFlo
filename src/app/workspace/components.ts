import { PanelTab } from "@/modules/workspaces/ui";
import CanvasPanel from "./CanvasPanel";
import ContentPanel from "./ContentPanel";
import DetailsPanelHost from "./DetailsPanelHost";
import LibraryPanel from "./LibraryPanel";

/** The component for each panel kind, by the `component` name given to addPanel. */
export const COMPONENTS = {
  canvas: CanvasPanel,
  library: LibraryPanel,
  details: DetailsPanelHost,
  content: ContentPanel,
};

export const TAB_COMPONENTS = { fixed: PanelTab, panel: PanelTab };
export const DEFAULT_TAB = PanelTab;
