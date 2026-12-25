import type { ImageAsset } from "@/domain/canvas/space";

export const CONTENT_FILTERS = [
  { id: "all", label: "All" },
  { id: "live", label: "Live" },
  { id: "copy", label: "Copies" },
  { id: "missing", label: "Missing" },
] as const;

export type ContentFilter = (typeof CONTENT_FILTERS)[number]["id"];

/** The items to show: those of the chosen kind whose name matches, ordered by name. */
export function filterContent(
  assets: ImageAsset[],
  query: string,
  filter: ContentFilter,
): ImageAsset[] {
  const wanted = query.trim().toLowerCase();
  return assets
    .filter((asset) => {
      if (filter === "live" && !asset.live) return false;
      if (filter === "copy" && asset.live) return false;
      if (filter === "missing" && !asset.missing) return false;
      return asset.name.toLowerCase().includes(wanted);
    })
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
}
