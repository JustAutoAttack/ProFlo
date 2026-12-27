import { create } from "zustand";

/** The colors that change how everything looks without changing any saved item. */
export type Look = {
  /** Plain colors: show every item in its default color. */
  plain: boolean;
  /** The color of a space that has none of its own, or null for the built-in tint. */
  spaceBackground: string | null;
  spaceBorder: string | null;
  /** The grid color of a space that has none of its own, or null to suit its canvas. */
  gridColor: string | null;
};

type LookStore = Look & {
  /** Goes up on every change, so components that draw with these colors can re-render. */
  version: number;
  setLook: (look: Look) => void;
};

export const useLookStore = create<LookStore>()((set) => ({
  plain: false,
  spaceBackground: null,
  spaceBorder: null,
  gridColor: null,
  version: 0,
  setLook: (look) => set((state) => ({ ...look, version: state.version + 1 })),
}));
