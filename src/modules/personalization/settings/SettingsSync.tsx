import { useEffect } from "react";
import { useSettingsStore } from "@/stores/settings/settings";

/** Loads the saved settings at startup and applies the ones that show up everywhere. */
export default function SettingsSync() {
  const theme = useSettingsStore((state) => state.settings.theme);
  const accent = useSettingsStore((state) => state.settings.accent);

  useEffect(() => {
    void useSettingsStore.getState().load();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (accent === "custom") root.dataset.accent = "custom";
    else delete root.dataset.accent;
  }, [accent]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      document.documentElement.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && query.matches),
      );
    apply();
    if (theme !== "system") return;
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [theme]);

  return null;
}
