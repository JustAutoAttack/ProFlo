import { create } from "zustand";
import { loadJson, saveJson } from "../../stores/persisted";

const KEY = "ui.focus";

export type SelectionColor = "blue" | "system";

/** The flat colour selections use while the gradient accent is off. */
export function selectionCss(choice: SelectionColor): string {
  return choice === "system" ? "AccentColor" : "hsl(215 90% 55%)";
}

type Options = {
  /** The colour of selections while focus mode or Plain colors has the accent off. */
  selectionColor: SelectionColor;
  /** The colour of selections while Plain colors is on. */
  plainSelectionColor: SelectionColor;
  /** While focus mode is on, the custom accent is switched off. */
  disableAccent: boolean;
  /** While focus mode is on, notices are hidden. Errors always show. */
  disableNotices: boolean;
};

type FocusStore = Options & {
  /** Off at every launch on purpose, like Plain colors. */
  on: boolean;
  loaded: boolean;
  load: () => Promise<void>;
  toggle: () => void;
  setOption: (patch: Partial<Options>) => void;
};

export const useFocusStore = create<FocusStore>()((set, get) => ({
  on: false,
  selectionColor: "blue",
  plainSelectionColor: "blue",
  disableAccent: true,
  disableNotices: true,
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    const value = await loadJson(KEY);
    const data = (value && typeof value === "object" ? value : {}) as Partial<
      Record<keyof Options, unknown>
    >;
    set({
      loaded: true,
      plainSelectionColor:
        data.plainSelectionColor === "system" ||
        data.plainSelectionColor === "blue"
          ? data.plainSelectionColor
          : get().plainSelectionColor,
      selectionColor:
        data.selectionColor === "system" || data.selectionColor === "blue"
          ? data.selectionColor
          : get().selectionColor,
      disableAccent:
        typeof data.disableAccent === "boolean"
          ? data.disableAccent
          : get().disableAccent,
      disableNotices:
        typeof data.disableNotices === "boolean"
          ? data.disableNotices
          : get().disableNotices,
    });
  },
  toggle: () => set({ on: !get().on }),
  setOption: (patch) => {
    set(patch);
    const {
      disableAccent,
      disableNotices,
      selectionColor,
      plainSelectionColor,
    } = get();
    saveJson(KEY, {
      disableAccent,
      disableNotices,
      selectionColor,
      plainSelectionColor,
    });
  },
}));
