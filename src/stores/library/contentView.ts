import { create } from "zustand";
import { loadKv, saveKv } from "@/ipc/kv";

const KEY = "ui.content.view";

export const TILE_SIZE = { min: 64, max: 192, start: 104 };

type View = {
  /** The smallest width of a tile, in pixels. */
  tileSize: number;
  detailsHidden: boolean;
  /** The details pane's size beside the grid, and under it. */
  detailsWidth: number;
  detailsHeight: number;
};

type ContentViewStore = View & {
  load: () => Promise<void>;
  change: (next: Partial<View>) => void;
  save: () => void;
};

let loaded = false;

/** How every Content panel looks. */
export const useContentViewStore = create<ContentViewStore>()((set, get) => ({
  tileSize: TILE_SIZE.start,
  detailsHidden: false,
  detailsWidth: 240,
  detailsHeight: 120,
  load: async () => {
    if (loaded) return;
    loaded = true;
    try {
      const text = await loadKv(KEY);
      if (text) set(JSON.parse(text) as Partial<View>);
    } catch (error) {
      console.warn("Could not read the content view", error);
    }
  },
  change: (next) => set(next),
  save: () => {
    const { tileSize, detailsHidden, detailsWidth, detailsHeight } = get();
    void saveKv(
      KEY,
      JSON.stringify({
        tileSize,
        detailsHidden,
        detailsWidth,
        detailsHeight,
      }),
    ).catch((error) => console.warn("Could not save the content view", error));
  },
}));
