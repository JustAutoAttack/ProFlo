import type { Id } from "@/domain/library/library";
import { create } from "zustand";
import type { Camera } from "@/domain/canvas/geometry";
import * as ipc from "@/ipc/session";
import {
  DEFAULT_SESSION,
  parseSession,
  type SavedNav,
  type Session,
} from "@/domain/canvas/session";

/** How long to wait after the last change before writing. Not undo steps, just a bookmark. */
const SAVE_DELAY_MS = 500;

type SessionStore = {
  loaded: boolean;
  /** What was saved when the app started. */
  initial: Session;
  /** What is true now, and what gets saved. */
  current: Session;
  load: () => Promise<void>;
  /** The view a canvas should open at: its own saved view, or the old single one for the first canvas. */
  viewportFor: (canvasId: string) => SavedNav | null;
  /** Remembers where one canvas is. */
  setNav: (canvasId: string, path: Id[], camera: Camera) => void;
  /** Forgets a canvas that was closed. */
  dropViewport: (canvasId: string) => void;
  setPanels: (
    panels: Partial<Pick<Session, "treeOpen" | "detailsOpen">>,
  ) => void;
  setDeveloperOpen: (open: boolean) => void;
  /** Writes any pending change now. */
  flush: () => void;
};

let timer: number | undefined;

function without(
  views: Record<string, SavedNav>,
  id: string,
): Record<string, SavedNav> {
  const next = { ...views };
  delete next[id];
  return next;
}

export const useSessionStore = create<SessionStore>()((set, get) => {
  function write() {
    window.clearTimeout(timer);
    timer = undefined;
    ipc
      .saveSession(JSON.stringify(get().current))
      .catch((error) => console.error("Could not save the session", error));
  }

  function schedule() {
    window.clearTimeout(timer);
    timer = window.setTimeout(write, SAVE_DELAY_MS);
  }

  return {
    loaded: false,
    initial: DEFAULT_SESSION,
    current: DEFAULT_SESSION,
    load: async () => {
      if (get().loaded) return;
      let session = DEFAULT_SESSION;
      try {
        session = parseSession(await ipc.loadSession());
      } catch (error) {
        console.error("Could not read the saved session", error);
      }
      set({ loaded: true, initial: session, current: session });
    },
    viewportFor: (canvasId) => {
      const { current, initial } = get();
      return (
        current.views[canvasId] ??
        initial.views[canvasId] ??
        (canvasId === "canvas" ? initial.nav : null)
      );
    },
    setNav: (canvasId, path, camera) => {
      set((state) => ({
        current: {
          ...state.current,
          // Once the first canvas has its own view, the old single one is not needed
          nav: canvasId === "canvas" ? null : state.current.nav,
          views: {
            ...state.current.views,
            [canvasId]: { path, camera: { ...camera } },
          },
        },
      }));
      schedule();
    },
    dropViewport: (canvasId) => {
      set((state) => ({
        initial: {
          ...state.initial,
          nav: canvasId === "canvas" ? null : state.initial.nav,
          views: without(state.initial.views, canvasId),
        },
        current: {
          ...state.current,
          nav: canvasId === "canvas" ? null : state.current.nav,
          views: without(state.current.views, canvasId),
        },
      }));
      schedule();
    },
    setPanels: (panels) => {
      const { current } = get();
      const changed = Object.entries(panels).some(
        ([key, value]) => current[key as keyof typeof panels] !== value,
      );
      if (!changed) return;
      set({ current: { ...current, ...panels } });
      schedule();
    },
    setDeveloperOpen: (open) => {
      const { current } = get();
      if (current.developerOpen === open) return;
      set({ current: { ...current, developerOpen: open } });
      schedule();
    },
    flush: () => {
      if (timer !== undefined && get().loaded) write();
    },
  };
});
