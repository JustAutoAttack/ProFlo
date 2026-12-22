import { create } from "zustand";
import { loadJson, saveJson } from "@/lib/persisted";

const KEY = "ui.dashboard-bg";
const FIT_KEY = "ui.dashboard-bg-fit";
const SAVE_DELAY_MS = 300;

type DashboardBgStore = {
  /** "#rrggbb", or null for the default look. */
  color: string | null;
  loaded: boolean;
  /** How the image sits: whole ("contain") or filling and cropped ("cover"). */
  fit: "cover" | "contain";
  setFit: (fit: "cover" | "contain") => void;
  load: () => Promise<void>;
  setColor: (color: string | null) => void;
};

let timer: number | undefined;

export const useDashboardBgStore = create<DashboardBgStore>()((set, get) => ({
  color: null,
  loaded: false,
  fit: "contain",
  setFit: (fit) => {
    set({ fit });
    saveJson(FIT_KEY, fit);
  },
  load: async () => {
    if (get().loaded) return;
    let color: string | null = null;
    try {
      const value = await loadJson(KEY, "proflo-dashboard-bg");
      if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) {
        color = value;
      }
    } catch {
      // A bad save means the default look
    }
    const fit = await loadJson(FIT_KEY).catch(() => null);
    set({ color, loaded: true, fit: fit === "cover" ? "cover" : "contain" });
  },
  setColor: (color) => {
    set({ color });
    window.clearTimeout(timer);
    timer = window.setTimeout(() => saveJson(KEY, color), SAVE_DELAY_MS);
  },
}));
