import type { CSSProperties } from "react";

/** True if every word of the query appears in the given texts. An empty query matches all. */
export function matches(
  query: string,
  ...texts: (string | undefined)[]
): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = texts.filter(Boolean).join(" ").toLowerCase();
  return words.every((word) => haystack.includes(word));
}

/**
 * Attributes for one searchable setting. Every setting carries `data-setting`; one that does
 * not match the Settings search is hidden. Sections and subsections hide themselves when none
 * of their settings is showing (see the search styles in SettingsPage).
 */
export function settingProps(
  query: string,
  ...texts: (string | undefined)[]
): { "data-setting": string; hidden: boolean; style?: CSSProperties } {
  if (matches(query, ...texts)) return { "data-setting": "", hidden: false };
  return { "data-setting": "", hidden: true, style: { display: "none" } };
}
