import { create } from "zustand";
import { loadJson, saveJson } from "@/lib/persisted";

const KEY = "ui.brush";
const LEGACY_KEY = "proflo-brush";
const HEX = /^#[0-9a-f]{6}$/i;
const MAX_PALETTE = 24;
const DEFAULT_PALETTE = [
  "#111827",
  "#ef4444",
  "#f59e0b",
  "#22c55e",
  "#3b82f6",
  "#a855f7",
  "#ffffff",
];

const MAX_PRESETS = 24;

export type BrushPreset = {
  name: string;
  color: string;
  size: number;
};

type Saved = {
  color: string;
  size: number;
  palette: string[];
  presets: BrushPreset[];
};

const FALLBACK: Saved = {
  color: DEFAULT_PALETTE[0],
  size: 4,
  palette: DEFAULT_PALETTE,
  presets: [],
};

function parsePresets(value: unknown): BrushPreset[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is BrushPreset => {
      const preset = entry as Partial<BrushPreset> | null;
      return (
        typeof preset?.name === "string" &&
        typeof preset.color === "string" &&
        HEX.test(preset.color) &&
        typeof preset.size === "number" &&
        preset.size >= 1 &&
        preset.size <= 200
      );
    })
    .slice(0, MAX_PRESETS);
}

function parse(value: unknown): Saved {
  if (!value || typeof value !== "object") return FALLBACK;
  const data = value as Record<string, unknown>;
  const palette = Array.isArray(data.palette)
    ? data.palette
        .filter(
          (c: unknown): c is string => typeof c === "string" && HEX.test(c),
        )
        .slice(0, MAX_PALETTE)
    : FALLBACK.palette;
  return {
    color:
      typeof data.color === "string" && HEX.test(data.color)
        ? data.color
        : FALLBACK.color,
    size:
      typeof data.size === "number" && data.size >= 1 && data.size <= 200
        ? data.size
        : FALLBACK.size,
    palette,
    presets: parsePresets(data.presets),
  };
}

function save(state: Saved) {
  saveJson(KEY, {
    color: state.color,
    size: state.size,
    palette: state.palette,
    presets: state.presets,
  });
}

type BrushStore = Saved & {
  load: () => Promise<void>;
  setColor: (color: string) => void;
  /** Size on screen, in pixels. */
  setSize: (size: number) => void;
  addColor: (color: string) => void;
  removeColor: (color: string) => void;
  /** Keeps the current color and size under a name, replacing a preset of that name. */
  savePreset: (name: string) => void;
  applyPreset: (name: string) => void;
  removePreset: (name: string) => void;
};

export const useBrushStore = create<BrushStore>()((set, get) => ({
  ...FALLBACK,
  load: async () => {
    set(parse(await loadJson(KEY, LEGACY_KEY)));
  },
  setColor: (color) => {
    set({ color });
    save(get());
  },
  setSize: (size) => {
    set({ size });
    save(get());
  },
  addColor: (color) => {
    const { palette } = get();
    if (palette.includes(color) || palette.length >= MAX_PALETTE) return;
    set({ palette: [...palette, color] });
    save(get());
  },
  savePreset: (name) => {
    const clean = name.trim().slice(0, 40);
    if (!clean) return;
    const { presets, color, size } = get();
    const next = { name: clean, color, size };
    const at = presets.findIndex(
      (p) => p.name.toLowerCase() === clean.toLowerCase(),
    );
    if (at === -1 && presets.length >= MAX_PRESETS) return;
    set({
      presets:
        at === -1
          ? [...presets, next]
          : presets.map((p, i) => (i === at ? next : p)),
    });
    save(get());
  },
  applyPreset: (name) => {
    const preset = get().presets.find((p) => p.name === name);
    if (!preset) return;
    set({ color: preset.color, size: preset.size });
    save(get());
  },
  removePreset: (name) => {
    set({ presets: get().presets.filter((p) => p.name !== name) });
    save(get());
  },
  removeColor: (color) => {
    set({ palette: get().palette.filter((c) => c !== color) });
    save(get());
  },
}));
