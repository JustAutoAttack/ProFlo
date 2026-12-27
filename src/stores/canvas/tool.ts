import { create } from "zustand";
import { loadJson, saveJson } from "@/lib/persisted";

export type Tool =
  | "select"
  | "pan"
  | "brush"
  | "text"
  | "eraser"
  | "comment"
  | "rectangle"
  | "ellipse"
  | "line"
  | "arrow";

const KEY = "ui.tool";
const REMEMBERED: Tool[] = ["select", "pan", "brush", "text"];

type ToolStore = {
  tool: Tool;
  load: () => Promise<void>;
  setTool: (tool: Tool) => void;
};

export const useToolStore = create<ToolStore>()((set) => ({
  tool: "select",
  // The eraser is never restored: it deletes, so it should be a deliberate choice each launch
  load: async () => {
    const value = await loadJson(KEY);
    if (REMEMBERED.includes(value as Tool)) set({ tool: value as Tool });
  },
  setTool: (tool) => {
    set({ tool });
    saveJson(KEY, tool);
  },
}));
