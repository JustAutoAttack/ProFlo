import { useEffect } from "react";
import { onUpdateChecked } from "@/ipc/updates";
import { useSettingsStore } from "@/stores/settings/settings";
import { useUpdateStore } from "@/stores/workspace/updates";

/**
 * Keeps this window up to date about updates, if the setting is on. It checks once as the
 * window opens. The schedule after that lives in Rust, which keeps time while the window is
 * hidden. Renders nothing.
 */
export default function UpdateEvents() {
  const enabled = useSettingsStore(
    (state) =>
      state.loaded &&
      state.settings.setupDone &&
      state.settings.checkForUpdates,
  );

  useEffect(() => {
    // Development builds have nothing to update to
    if (!enabled || import.meta.env.DEV) return;
    const check = () => void useUpdateStore.getState().check(false);
    check();
    const subscription = onUpdateChecked((version) => {
      if (version) check();
      else useUpdateStore.getState().noteChecked();
    });
    return () => {
      void subscription.then((unlisten) => unlisten());
    };
  }, [enabled]);

  return null;
}
