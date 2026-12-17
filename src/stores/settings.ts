import { create } from "zustand";
import * as ipc from "../ipc/settings";
import {
  DEFAULT_SETTINGS,
  THEMES,
  parseSettings,
  type Settings,
  type ThemeChoice,
} from "../model/settings";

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

type SettingsStore = {
  loaded: boolean;
  settings: Settings;
  load: () => Promise<void>;
  /** Reads the saved settings again, for after a restore replaced them. */
  reload: () => Promise<void>;
  /** Changes some settings and saves them at once. */
  update: (patch: Partial<Settings>) => void;
};

export const useSettingsStore = create<SettingsStore>()((set, get) => ({
  loaded: false,
  settings: { ...DEFAULT_SETTINGS, theme: cachedTheme() },
  load: async () => {
    if (get().loaded) return;
    let settings = DEFAULT_SETTINGS;
    try {
      settings = parseSettings(await ipc.loadSettings());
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
    const settings = { ...get().settings, ...patch };
    rememberTheme(settings.theme);
    set({ settings });
    ipc
      .saveSettings(JSON.stringify(settings))
      .catch((error) => console.error("Could not save the settings", error));
  },
}));
