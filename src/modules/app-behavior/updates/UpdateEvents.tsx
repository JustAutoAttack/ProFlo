import { useEffect } from "react";
import { useSettingsStore } from "@/stores/settings/settings";
import { useUpdateStore } from "@/stores/workspace/updates";

const FIRST_CHECK_MS = 15_000;
const EVERY_MS = 6 * 60 * 60 * 1000;

/**
 * Checks for updates a little after launch and every few hours while running, if the setting
 * is on. It only checks: nothing downloads until the person agrees. Renders nothing.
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
    const first = window.setTimeout(check, FIRST_CHECK_MS);
    const every = window.setInterval(check, EVERY_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(every);
    };
  }, [enabled]);

  return null;
}
