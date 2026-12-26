import type { Id } from "@/domain/library/library";
import { create } from "zustand";

/** Something outside the canvas (the tree, the breadcrumbs, a button) asking it to go somewhere. */
type Target =
  | { kind: "placement"; placement: Id; nonce: number }
  | { kind: "path"; path: Id[]; nonce: number };

type NavigationStore = {
  target: Target | null;
  /** The spaces the canvas is inside, from Home down. Published by the canvas. */
  path: Id[];
  /** Go to a placement: a space is opened, anything else is brought into view. */
  goTo: (placement: Id) => void;
  /** Go to a space by the path of space ids leading to it, starting with Home. */
  goToPath: (path: Id[]) => void;
  setPath: (path: Id[]) => void;
};

function samePath(a: Id[], b: Id[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

export const useNavigationStore = create<NavigationStore>()((set) => ({
  target: null,
  path: [],
  goTo: (placement) =>
    set((state) => ({
      target: {
        kind: "placement",
        placement,
        nonce: (state.target?.nonce ?? 0) + 1,
      },
    })),
  goToPath: (path) =>
    set((state) => ({
      target: { kind: "path", path, nonce: (state.target?.nonce ?? 0) + 1 },
    })),
  setPath: (path) =>
    set((state) => (samePath(state.path, path) ? state : { path })),
}));
