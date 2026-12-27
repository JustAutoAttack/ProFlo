import { compareIds } from "@/domain/library/library";
import {
  placementsIn,
  type Id,
  type LibraryState,
} from "@/domain/library/library";
import { tally, type Counts, type Described } from "@/domain/library/stats";

export type Kind =
  "project" | "images" | "texts" | "drawings" | "shapes" | "spaces";

export const LABELS: Record<Kind, string> = {
  project: "Projects",
  images: "Images",
  texts: "Text",
  drawings: "Drawings",
  shapes: "Shapes",
  spaces: "Spaces",
};

/** A stable empty map, so memoized stats don't recompute while sizes are loading. */
export const NO_SIZES: Record<string, number> = {};

export interface ProjectSummary {
  id: Id;
  title: string;
  cover: string | null;
  counts: Counts;
}

export function countsFor(
  library: LibraryState,
  root: Id,
  sizes: Record<string, number>,
): Counts {
  return tally(
    root,
    (space) =>
      placementsIn(library, space).map((placement) => placement.object),
    (id): Described | null => {
      const object = library.objects[id];
      if (!object) return null;
      return {
        kind: object.kind,
        asset:
          object.kind === "image" || object.kind === "document"
            ? object.assetId
            : undefined,
        size:
          object.kind === "text" ||
          object.kind === "drawing" ||
          object.kind === "shape"
            ? (object.data?.length ?? 0)
            : undefined,
      };
    },
    sizes,
  );
}

/** Every project in the library, oldest first, with what it holds. */
export function summarizeProjects(
  library: LibraryState,
  sizes: Record<string, number>,
): ProjectSummary[] {
  const list: ProjectSummary[] = [];
  for (const object of Object.values(library.objects)) {
    if (object.kind !== "space" || !object.project) continue;
    list.push({
      id: object.id,
      title: object.title,
      cover: object.cover ?? null,
      counts: countsFor(library, object.id, sizes),
    });
  }
  list.sort((a, b) => compareIds(a.id, b.id));
  return list;
}

/** Items in a project: images, text, drawings and spaces. */
export function totalCount(counts: Counts): number {
  return (
    counts.images +
    counts.texts +
    counts.drawings +
    counts.shapes +
    counts.spaces
  );
}

/** Stored bytes in a project: images, text and drawings. */
export function totalBytes(counts: Counts): number {
  return (
    counts.bytes + counts.textBytes + counts.drawingBytes + counts.shapeBytes
  );
}
