import { useAssetStore } from "@/stores/library/assets";
import { useLibraryStore } from "@/stores/library/library";

// The library is loaded once per window, whatever panels it has
let booting: Promise<void> | null = null;

export function bootLibrary() {
  // Assets first, so images can be drawn as soon as the library arrives
  booting ??= (async () => {
    await useAssetStore.getState().load();
    await useLibraryStore.getState().load();
  })();
}
