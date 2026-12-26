import type { Id } from "@/domain/library/library";
import { useEffect, useState } from "react";
import { create } from "zustand";
import { useToolStore, type Tool } from "./tool";

export const EMPTY_PATH: Id[] = [];

type CanvasStore = {
  /** The canvas that was last clicked. Shortcuts, navigation, the Library and Details follow it. */
  active: string;
  ids: string[];
  /** Each canvas has its own tool and its own path (from Home down). */
  tools: Record<string, Tool>;
  paths: Record<string, Id[]>;
  setActive: (id: string) => void;
  register: (id: string) => void;
  unregister: (id: string) => void;
  setTool: (id: string, tool: Tool) => void;
  setPath: (id: string, path: Id[]) => void;
  /** Where a canvas that is about to open should start, by canvas id. */
  opening: Record<string, Id[]>;
  openAt: (id: string, path: Id[]) => void;
  /** Reads that path and forgets it. */
  takeOpening: (id: string) => Id[] | null;
};

export const useCanvasStore = create<CanvasStore>()((set, get) => ({
  active: "canvas",
  ids: [],
  tools: {},
  paths: {},
  opening: {},
  openAt: (id, path) =>
    set((state) => ({ opening: { ...state.opening, [id]: path } })),
  takeOpening: (id) => {
    const path = get().opening[id];
    if (!path) return null;
    set((state) => {
      const opening = { ...state.opening };
      delete opening[id];
      return { opening };
    });
    return path;
  },
  setActive: (id) =>
    set((state) => (state.active === id ? state : { active: id })),
  register: (id) =>
    set((state) =>
      state.ids.includes(id)
        ? state
        : {
            ids: [...state.ids, id],
            active: state.ids.includes(state.active) ? state.active : id,
          },
    ),
  unregister: (id) =>
    set((state) => {
      const ids = state.ids.filter((other) => other !== id);
      const tools = { ...state.tools };
      const paths = { ...state.paths };
      delete tools[id];
      delete paths[id];
      return {
        ids,
        tools,
        paths,
        active: state.active === id ? (ids[0] ?? "canvas") : state.active,
      };
    }),
  setTool: (id, tool) =>
    set((state) => ({ tools: { ...state.tools, [id]: tool } })),
  setPath: (id, path) =>
    set((state) => {
      const old = state.paths[id];
      if (
        old &&
        old.length === path.length &&
        old.every((value, i) => value === path[i])
      ) {
        return state;
      }
      return { paths: { ...state.paths, [id]: path } };
    }),
}));

/** The last tool chosen anywhere, used only to start a canvas that has none yet. */
function startTool(): Tool {
  const last = useToolStore.getState().tool;
  return last === "eraser" ? "select" : last;
}

/**
 * The tool of one canvas. A canvas with no tool takes the last one chosen, once,
 * and keeps it as its own, so a tool picked in another canvas never changes it.
 */
export function useCanvasTool(id: string): Tool {
  const own = useCanvasStore((state) => state.tools[id]);
  const [seed] = useState(startTool);
  useEffect(() => {
    if (own === undefined) {
      useCanvasStore.getState().setTool(id, seed);
    }
  }, [id, own, seed]);
  return own ?? seed;
}

export function getCanvasTool(id: string): Tool {
  const own = useCanvasStore.getState().tools[id];
  return own ?? startTool();
}

export function setCanvasTool(id: string, tool: Tool) {
  useCanvasStore.getState().setTool(id, tool);
  // Remembered as the last tool, so the next launch and new canvases start with it
  useToolStore.getState().setTool(tool);
}
