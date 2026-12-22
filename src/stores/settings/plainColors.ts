import { create } from "zustand";
import { pushEvent } from "@/stores/ui/feed";

type PlainColorsStore = {
  /** Show every item in its default color. Display only: nothing is edited or saved. */
  on: boolean;
  set: (on: boolean) => void;
  toggle: () => void;
};

/** Off at every launch on purpose, so changed colors never seem to be lost. */
export const usePlainColorsStore = create<PlainColorsStore>()((set, get) => ({
  on: false,
  set: (on) => set({ on }),
  toggle: () => {
    const on = !get().on;
    set({ on });
    pushEvent(on ? "Plain colors on" : "Plain colors off");
  },
}));
