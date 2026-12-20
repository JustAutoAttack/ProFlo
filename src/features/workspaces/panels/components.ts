import CanvasPanel from "./CanvasPanel";
import DetailsPanelHost from "./DetailsPanelHost";
import LibraryPanel from "./LibraryPanel";
import PanelTab from "./PanelTab";

/** The component for each panel kind, by the `component` name given to addPanel. */
export const COMPONENTS = {
  canvas: CanvasPanel,
  library: LibraryPanel,
  details: DetailsPanelHost,
};

export const TAB_COMPONENTS = { fixed: PanelTab, panel: PanelTab };
export const DEFAULT_TAB = PanelTab;
