import { create } from "zustand";
import { listAssets } from "@/ipc/assets";
import type { ImageAsset } from "@/domain/canvas/space";
import { setDefaultThumbnail } from "@/domain/settings/thumbnailMode";
import { useSettingsStore } from "@/stores/settings/settings";

type AssetStore = {
  assets: Record<string, ImageAsset>;
  load: () => Promise<void>;
  add: (list: ImageAsset[]) => void;
  /** Drops images that no longer exist in the library. */
  sync: () => Promise<void>;
};

export const useAssetStore = create<AssetStore>()((set, get) => ({
  assets: {},
  load: async () => get().add(await listAssets()),
  add: (list) =>
    set((state) => {
      const assets = { ...state.assets };
      // Keep the existing object for a known asset, so its thumbnails are not remade
      for (const asset of list) assets[asset.id] ??= asset;
      return { assets };
    }),
  sync: async () => {
    const kept = new Set((await listAssets()).map((asset) => asset.id));
    const gone = Object.keys(get().assets).filter((id) => !kept.has(id));
    if (gone.length === 0) return;
    // The canvas forgets their previews by watching this store, so a later import makes them again
    set((state) => ({
      assets: Object.fromEntries(
        Object.entries(state.assets).filter(([id]) => kept.has(id)),
      ),
    }));
  },
}));

// A new default thumbnail has to rebuild what the canvas draws, which follows this store
useSettingsStore.subscribe((state) => {
  if (setDefaultThumbnail(state.settings.defaultThumbnail)) {
    useAssetStore.setState((current) => ({ assets: { ...current.assets } }));
  }
});
