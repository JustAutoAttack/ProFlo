/** Sizes are compared in steps of this many pixels, so a rounding jitter is not a change. */
export const SIZE_STEP = 8;

/** Rounds every size and drops what is not part of the arrangement (the active tab and dock). */
export function normalizeLayout(value: unknown): unknown {
  if (typeof value === "number") {
    return Math.round(value / SIZE_STEP) * SIZE_STEP;
  }
  if (Array.isArray(value)) return value.map(normalizeLayout);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      // Which tab or dock is active is not part of the arrangement
      if (key === "activeGroup" || key === "activeView") continue;
      out[key] = normalizeLayout(entry);
    }
    return out;
  }
  return value;
}
