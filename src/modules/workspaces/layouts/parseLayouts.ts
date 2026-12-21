import type { CollapsedMap } from "../dock/collapse/collapseStore";
import type { SavedLayout } from "./types";

export type ParsedLayouts = {
  layouts: Record<string, SavedLayout>;
  current: string | null;
  sig: string | null;
  preferred: string | null;
};

export function readCollapsed(value: unknown): CollapsedMap {
  const out: CollapsedMap = {};
  if (typeof value !== "object" || value === null) return out;
  for (const [id, entry] of Object.entries(value)) {
    const { width, height } = (entry ?? {}) as {
      width?: unknown;
      height?: unknown;
    };
    if (typeof width === "number" && typeof height === "number") {
      out[id] = { width, height };
    }
  }
  return out;
}

/** Reads the saved layouts file, ignoring anything that is not the right shape. */
export function parseLayoutsFile(value: unknown): ParsedLayouts {
  const layouts: Record<string, SavedLayout> = {};
  let current: string | null = null;
  let sig: string | null = null;
  let preferred: string | null = null;
  if (value && typeof value === "object") {
    const data = value as {
      layouts?: unknown;
      current?: unknown;
      sig?: unknown;
      preferred?: unknown;
    };
    if (data.layouts && typeof data.layouts === "object") {
      for (const [name, entry] of Object.entries(data.layouts)) {
        const saved = entry as Partial<SavedLayout> | null;
        if (!saved || typeof saved.dock !== "object" || saved.dock === null) {
          continue;
        }
        layouts[name] = {
          dock: saved.dock,
          collapsed: readCollapsed(saved.collapsed),
          savedAt: typeof saved.savedAt === "number" ? saved.savedAt : 0,
        };
      }
    }
    if (typeof data.preferred === "string" && data.preferred in layouts) {
      preferred = data.preferred;
    }
    if (typeof data.current === "string" && data.current in layouts) {
      current = data.current;
      if (typeof data.sig === "string") sig = data.sig;
    }
  }
  return { layouts, current, sig, preferred };
}
