import type { ImageAsset } from "@/domain/canvas/space";
import { contentType, type ContentType } from "@/domain/content/contentTypes";
import { folderOf, isWithin, type FolderTree } from "@/domain/content/folders";

export const CONTENT_FILTERS = [
  { id: "all", label: "All" },
  { id: "live", label: "Live" },
  { id: "clone", label: "Clones" },
  { id: "missing", label: "Missing" },
] as const;

export type ContentFilter = (typeof CONTENT_FILTERS)[number]["id"];

export type ContentView = {
  query: string;
  filter: ContentFilter;
  type: ContentType | "all";
  folder: string | null;
};

/** Whether anything is being looked for, which widens the view to subfolders. */
export const isSearching = ({ query, filter, type }: ContentView) =>
  query.trim() !== "" || filter !== "all" || type !== "all";

/**
 * The items to show, ordered by name. Normally those directly in the open folder. While
 * searching or filtering, the matches anywhere below it too.
 */
export function filterContent(
  assets: ImageAsset[],
  tree: FolderTree,
  view: ContentView,
): ImageAsset[] {
  const wanted = view.query.trim().toLowerCase();
  const deep = isSearching(view);
  return assets
    .filter((asset) => {
      const at = folderOf(tree, asset.id);
      if (deep ? !isWithin(tree, at, view.folder) : at !== view.folder) {
        return false;
      }
      if (view.type !== "all" && contentType(asset) !== view.type) return false;
      if (view.filter === "live" && !asset.live) return false;
      if (view.filter === "clone" && asset.live) return false;
      if (view.filter === "missing" && !asset.missing) return false;
      return asset.name.toLowerCase().includes(wanted);
    })
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
}
