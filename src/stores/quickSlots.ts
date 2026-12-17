import { create } from "zustand";
import { useFocusStore } from "@/features/focus/focus";
import { rotateSelection, scaleSelection } from "@/features/organize/actions";
import { currentDock } from "@/features/panels/dockAccess";
import { useLayoutsStore } from "@/features/panels/layouts";
import { useChangelogDialog } from "@/features/settings/changelogStore";
import { useSettingsPage } from "@/features/settings/pageStore";
import { useBrushStore } from "./brush";
import { getCanvasHandle } from "./canvasHandles";
import { useDashboardStore } from "./dashboard";
import { useEraserStore } from "./eraser";
import { pushEvent } from "./feed";
import { useLibraryStore } from "./library";
import { loadJson, saveJson } from "./persisted";
import { openTrash } from "./trashUi";
import { setCanvasTool, useViewportStore } from "./viewport";

export const QUICK_SLOTS = 10;
const KEY = "ui.quick-slots";

export const ERASER_SIZES = [8, 16, 32, 64, 100];

export type OpenTarget =
  "settings" | "dashboard" | "focus" | "trash" | "changelog";

export const OPEN_TARGETS: { id: OpenTarget; label: string }[] = [
  { id: "settings", label: "Settings" },
  { id: "dashboard", label: "Dashboard" },
  { id: "focus", label: "Focus mode" },
  { id: "trash", label: "Trash" },
  { id: "changelog", label: "Changelog" },
];

export type CreateKind = "text" | "space";

export const CREATE_KINDS: { id: CreateKind; label: string }[] = [
  { id: "text", label: "Text" },
  { id: "space", label: "Space" },
];

/** Positive turns clockwise. */
export const ROTATE_DEGREES = [-90, -45, -15, 15, 45, 90];
export const SCALE_FACTORS = [0.5, 0.8, 1.25, 2];
export const ZOOM_PERCENTS = [25, 50, 100, 200, 400];

/** What a quick slot does when its key is pressed. */
export type SlotAction =
  | { type: "brush"; name: string }
  | { type: "eraser"; size: number }
  | { type: "layout"; name: string }
  | { type: "project"; id: number }
  | { type: "open"; target: OpenTarget }
  | { type: "create"; kind: CreateKind }
  | { type: "rotate"; degrees: number }
  | { type: "scale"; factor: number }
  | { type: "zoom"; percent: number };

function parseAction(value: unknown): SlotAction | null {
  const a = value as Record<string, unknown> | null;
  if (!a || typeof a !== "object") return null;
  if (a.type === "brush" && typeof a.name === "string")
    return { type: "brush", name: a.name };
  if (a.type === "layout" && typeof a.name === "string")
    return { type: "layout", name: a.name };
  if (a.type === "eraser" && typeof a.size === "number" && a.size > 0)
    return { type: "eraser", size: a.size };
  if (a.type === "project" && typeof a.id === "number")
    return { type: "project", id: a.id };
  if (
    a.type === "open" &&
    OPEN_TARGETS.some((target) => target.id === a.target)
  )
    return { type: "open", target: a.target as OpenTarget };
  if (a.type === "create" && (a.kind === "text" || a.kind === "space"))
    return { type: "create", kind: a.kind };
  if (
    a.type === "rotate" &&
    typeof a.degrees === "number" &&
    Number.isFinite(a.degrees) &&
    a.degrees !== 0 &&
    Math.abs(a.degrees) <= 360
  )
    return { type: "rotate", degrees: a.degrees };
  if (
    a.type === "scale" &&
    typeof a.factor === "number" &&
    Number.isFinite(a.factor) &&
    a.factor > 0
  )
    return { type: "scale", factor: a.factor };
  if (
    a.type === "zoom" &&
    typeof a.percent === "number" &&
    Number.isFinite(a.percent) &&
    a.percent > 0
  )
    return { type: "zoom", percent: a.percent };
  return null;
}

type QuickStore = {
  slots: (SlotAction | null)[];
  loaded: boolean;
  load: () => Promise<void>;
  assign: (slot: number, action: SlotAction | null) => void;
};

export const useQuickSlots = create<QuickStore>()((set, get) => ({
  slots: Array.from({ length: QUICK_SLOTS }, () => null),
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    const value = await loadJson(KEY);
    const list = Array.isArray(value) ? value : [];
    set({
      loaded: true,
      slots: Array.from({ length: QUICK_SLOTS }, (_, i) =>
        parseAction(list[i]),
      ),
    });
  },
  assign: (slot, action) => {
    const slots = get().slots.map((entry, i) =>
      i === slot - 1 ? action : entry,
    );
    set({ slots });
    saveJson(KEY, slots);
  },
}));

function openTarget(target: OpenTarget) {
  switch (target) {
    case "settings":
      useSettingsPage.getState().setOpen(true);
      return;
    case "dashboard":
      useDashboardStore.getState().show();
      return;
    case "focus":
      useFocusStore.getState().toggle();
      return;
    case "trash":
      openTrash();
      return;
    case "changelog":
      useChangelogDialog.getState().show();
      return;
  }
}

/**
 * Runs what slot `n` (1 to 10) is set to. Does nothing for an empty slot. `origin` is the
 * screen point the radial menu was opened at; new objects are placed there.
 */
export function runQuickSlot(n: number, origin?: { x: number; y: number }) {
  const action = useQuickSlots.getState().slots[n - 1];
  if (!action) return;
  const active = useViewportStore.getState().active;
  switch (action.type) {
    case "brush": {
      const brush = useBrushStore.getState();
      if (!brush.presets.some((p) => p.name === action.name)) return;
      brush.applyPreset(action.name);
      setCanvasTool(active, "brush");
      return;
    }
    case "eraser":
      useEraserStore.getState().setSize(action.size);
      setCanvasTool(active, "eraser");
      return;
    case "layout": {
      const dock = currentDock();
      if (dock && useLayoutsStore.getState().apply(action.name, dock)) {
        pushEvent(`Switched to layout “${action.name}”`);
      }
      return;
    }
    case "project":
      if (useLibraryStore.getState().library.objects[action.id]) {
        useDashboardStore.getState().enter(action.id);
      }
      return;
    case "open":
      openTarget(action.target);
      return;
    case "create":
      getCanvasHandle(active)?.createAt(action.kind, origin ?? null);
      return;
    case "rotate":
      void rotateSelection(action.degrees);
      return;
    case "scale":
      void scaleSelection(action.factor);
      return;
    case "zoom":
      getCanvasHandle(active)?.setZoomPercent(action.percent);
      return;
  }
}
