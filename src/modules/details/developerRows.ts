import type { Id } from "@/domain/library/library";
import {
  placementsIn,
  type LibraryObject,
  type Placement,
} from "@/domain/library/library";
import type { Library } from "@/modules/details/item/itemTypes";

/** The key/value pairs shown in the Developer panel for one item. */
export function developerRows({
  object,
  placement,
  library,
  path,
  canUndo,
  canRedo,
  hue,
}: {
  object: LibraryObject;
  placement: Placement | undefined;
  library: Library;
  path: Id[];
  canUndo: boolean;
  canRedo: boolean;
  hue: number;
}): [string, string][] {
  const space = object.kind === "space" ? object : null;
  const rows: [string, string][] = [
    ["object id", String(object.id)],
    ["kind", object.kind],
  ];
  if (object.kind === "image" || object.kind === "document")
    rows.push(["asset", object.assetId]);
  if (space) {
    rows.push(
      ["background", space.background ?? "null"],
      ["border", space.border ?? "null"],
      ["grid", space.grid ?? "null"],
      ["hue", String(hue)],
      ["contents", String(placementsIn(library, object.id).length)],
    );
  }
  if (placement) {
    rows.push(
      ["placement id", String(placement.id)],
      ["in space", String(placement.space)],
      ["group", placement.group != null ? String(placement.group) : "null"],
      ["rect", JSON.stringify(placement.rect)],
    );
  }
  rows.push(
    ["space path", path.join(" / ")],
    [
      "history",
      `undo ${canUndo ? "yes" : "no"} · redo ${canRedo ? "yes" : "no"}`,
    ],
    [
      "library",
      `${Object.keys(library.objects).length} objects · ${Object.keys(library.placements).length} placements`,
    ],
  );
  return rows;
}
