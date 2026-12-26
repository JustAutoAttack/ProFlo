import { parseId, type Id } from "@/domain/library/library";
import { create } from "zustand";
import { loadJson, saveJson } from "@/lib/persisted";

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
  | { type: "project"; id: Id }
  | { type: "open"; target: OpenTarget }
  | { type: "create"; kind: CreateKind }
  | { type: "rotate"; degrees: number }
  | { type: "scale"; factor: number }
  | { type: "zoom"; percent: number }
  | { type: "exit" };

function parseAction(value: unknown): SlotAction | null {
  const a = value as Record<string, unknown> | null;
  if (!a || typeof a !== "object") return null;
  if (a.type === "exit") return { type: "exit" };
  if (a.type === "brush" && typeof a.name === "string")
    return { type: "brush", name: a.name };
  if (a.type === "layout" && typeof a.name === "string")
    return { type: "layout", name: a.name };
  if (a.type === "eraser" && typeof a.size === "number" && a.size > 0)
    return { type: "eraser", size: a.size };
  // Slots saved before 1.2.0 hold an integer
  const project = a.type === "project" ? parseId(a.id) : null;
  if (project !== null) return { type: "project", id: project };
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
