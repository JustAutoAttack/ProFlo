import { parseId, type Id } from "@/domain/library/library";
export type SavedCamera = { x: number; y: number; zoom: number };

/** Where the person was: the spaces they are inside, from Home down, and the view in the last one. */
export type SavedNav = { path: Id[]; camera: SavedCamera };

/** What ProFlo remembers between launches. Stored by Rust as text, read defensively here. */
export type Session = {
  /** The first canvas's view in saves from before each canvas had its own. Read-only fallback. */
  nav: SavedNav | null;
  /** One saved view for each canvas panel, by panel id ("canvas", "canvas-2", ...). */
  views: Record<string, SavedNav>;
  treeOpen: boolean;
  detailsOpen: boolean;
  developerOpen: boolean;
};

export const DEFAULT_SESSION: Session = {
  nav: null,
  views: {},
  treeOpen: false,
  detailsOpen: false,
  developerOpen: false,
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseNav(value: unknown): SavedNav | null {
  if (typeof value !== "object" || value === null) return null;
  const { path, camera } = value as Record<string, unknown>;
  if (!Array.isArray(path) || path.length === 0) return null;
  const ids = path.map(parseId);
  if (!ids.every((id) => id !== null)) return null;
  if (typeof camera !== "object" || camera === null) return null;
  const { x, y, zoom } = camera as Record<string, unknown>;
  if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isFiniteNumber(zoom)) {
    return null;
  }
  if (zoom <= 0) return null;
  return { path: ids, camera: { x, y, zoom } };
}

function parseViews(value: unknown): Record<string, SavedNav> {
  const views: Record<string, SavedNav> = {};
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return views;
  }
  for (const [id, entry] of Object.entries(value)) {
    const nav = parseNav(entry);
    if (nav) views[id] = nav;
  }
  return views;
}

/** Reads saved text, keeping whatever is usable. Never throws: a bad save means defaults. */
export function parseSession(text: string | null): Session {
  if (!text) return DEFAULT_SESSION;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return DEFAULT_SESSION;
  }
  if (typeof value !== "object" || value === null) return DEFAULT_SESSION;
  const record = value as Record<string, unknown>;
  return {
    nav: parseNav(record.nav),
    views: parseViews(record.views),
    treeOpen: record.treeOpen === true,
    detailsOpen: record.detailsOpen === true,
    developerOpen: record.developerOpen === true,
  };
}
