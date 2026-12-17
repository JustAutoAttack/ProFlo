import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { WINDOW_LABEL } from "@/ipc/windowLabel";
import { useAssetStore } from "@/stores/assets";
import { useLibraryStore } from "@/stores/library";

/** Reloads the library when another window changed it. Renders nothing. */
export default function WindowSync() {
  useEffect(() => {
    let timer: number | undefined;
    const sub = listen<string>("library-changed", (event) => {
      if (event.payload === WINDOW_LABEL) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void useAssetStore
          .getState()
          .load()
          .catch(() => undefined)
          .then(() => useLibraryStore.getState().load());
      }, 60);
    }).catch(() => null);
    return () => {
      window.clearTimeout(timer);
      void sub.then((unlisten) => unlisten?.());
    };
  }, []);
  return null;
}
