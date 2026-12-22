import { create } from "zustand";
import * as ipc from "@/ipc/settings";
import {
  DEFAULT_SETTINGS,
  THEMES,
  joinSettings,
  parseSettings,
  splitSettings,
  type Settings,
  type ThemeChoice,
} from "@/domain/settings/settings";

/** The theme is also kept here, so the first paint can use it before the database answers. */
const THEME_CACHE = "proflo-theme";

function cachedTheme(): ThemeChoice {
  try {
    const value = window.localStorage.getItem(THEME_CACHE);
    return THEMES.includes(value as ThemeChoice)
      ? (value as ThemeChoice)
      : DEFAULT_SETTINGS.theme;
  } catch {
    return DEFAULT_SETTINGS.theme;
  }
}

function rememberTheme(theme: ThemeChoice) {
  try {
    window.localStorage.setItem(THEME_CACHE, theme);
  } catch {
    // Only a cache: losing it costs a brief flash at startup
  }
}

function persist(settings: Settings): Promise<void> {
  const { portable, machineLocal } = splitSettings(settings);
  return ipc
    .saveSettings(JSON.stringify(portable), JSON.stringify(machineLocal))
    .catch((error) => console.error("Could not save the settings", error));
}

type SettingsStore = {
  loaded: boolean;
  settings: Settings;
  load: () => Promise<void>;
  /** Reads the saved settings again, for after a restore replaced them. */
  reload: () => Promise<void>;
  /** Changes some settings and saves them at once. */
  update: (patch: Partial<Settings>) => void;
  /** Like `update`, and resolves once the change is saved, so Rust can be asked about it. */
  updateAndSave: (patch: Partial<Settings>) => Promise<void>;
};

export const useSettingsStore = create<SettingsStore>()((set, get) => {
  function apply(patch: Partial<Settings>): Promise<void> {
    const settings = { ...get().settings, ...patch };
    rememberTheme(settings.theme);
    set({ settings });
    return persist(settings);
  }

  return {
    loaded: false,
    settings: { ...DEFAULT_SETTINGS, theme: cachedTheme() },
    load: async () => {
      if (get().loaded) return;
      let settings = DEFAULT_SETTINGS;
      try {
        const saved = await ipc.loadSettings();
        const hasNew = Boolean(saved.portable || saved.local);
        if (hasNew) {
          settings = parseSettings(joinSettings(saved.portable, saved.local));
        } else if (saved.legacy) {
          // Settings saved by an older build: copy them into the two parts, once
          settings = parseSettings(saved.legacy);
          void persist(settings);
        }
      } catch (error) {
        console.error("Could not read the saved settings", error);
      }
      rememberTheme(settings.theme);
      set({ loaded: true, settings });
    },
    reload: async () => {
      set({ loaded: false });
      await get().load();
    },
    update: (patch) => {
      void apply(patch);
    },
    updateAndSave: apply,
  };
});
