import { invoke } from ".";
import type {
  Applied,
  Id,
  NewNode,
  PlacementMove,
  PlacementRect,
  Snapshot,
} from "@/domain/library/library";
import type { Crop, Rect } from "@/domain/canvas/space";
import type { ThumbMode } from "@/domain/settings/thumbnailMode";

export function loadSnapshot(): Promise<Snapshot> {
  return invoke<Snapshot>("load_snapshot");
}

export function seedSample(nodes: NewNode[]): Promise<Snapshot> {
  return invoke<Snapshot>("seed_sample", { nodes });
}

export function createSpace(
  parent: Id,
  title: string,
  rect: Rect,
): Promise<Applied> {
  return invoke<Applied>("create_space", { parent, title, rect });
}

export function setPlacementRects(changes: PlacementRect[]): Promise<Applied> {
  return invoke<Applied>("set_placement_rects", { changes });
}

export function deletePlacement(placement: Id): Promise<Applied> {
  return invoke<Applied>("delete_placement", { placement });
}

export function moveToNewSpace(
  placements: Id[],
  title: string,
): Promise<Applied> {
  return invoke<Applied>("move_to_new_space", { placements, title });
}

export function movePlacements(moves: PlacementMove[]): Promise<Applied> {
  return invoke<Applied>("move_placements", { moves });
}

export function groupPlacements(placements: Id[]): Promise<Applied> {
  return invoke<Applied>("group_placements", { placements });
}

export function ungroupPlacements(placements: Id[]): Promise<Applied> {
  return invoke<Applied>("ungroup_placements", { placements });
}

export function createImage(
  parent: Id,
  title: string,
  assetId: string,
  rect: Rect,
): Promise<Applied> {
  return invoke<Applied>("create_image", { parent, title, assetId, rect });
}

export function renameObject(object: Id, title: string): Promise<Applied> {
  return invoke<Applied>("rename_object", { object, title });
}

/** Renames several objects in one call, so it is one undo step. */
export function renameObjects(
  items: { object: Id; title: string }[],
): Promise<Applied> {
  return invoke<Applied>("rename_objects", { items });
}

/** A hex color, or null to go back to the default. */
export function setObjectBackground(
  object: Id,
  color: string | null,
): Promise<Applied> {
  return invoke<Applied>("set_object_background", { object, color });
}

/** A hex color, or null to go back to the default. */
export function setObjectBorder(
  object: Id,
  color: string | null,
): Promise<Applied> {
  return invoke<Applied>("set_object_border", { object, color });
}

/** A hex color, or null to go back to the default. */
export function setObjectGrid(
  object: Id,
  color: string | null,
): Promise<Applied> {
  return invoke<Applied>("set_object_grid", { object, color });
}

/** Leaves a space's contents out of the tree, or puts them back. */
export function setHideInTree(object: Id, hide: boolean): Promise<Applied> {
  return invoke<Applied>("set_hide_in_tree", { object, hide });
}

/** How a space's thumbnail is made. `items` are the images chosen for "images" mode. */
export function setThumbnail(
  object: Id,
  mode: ThumbMode,
  items: string[],
): Promise<Applied> {
  return invoke<Applied>("set_thumbnail", { object, mode, items });
}

export function setPlacementRect(placement: Id, rect: Rect): Promise<Applied> {
  return invoke<Applied>("set_placement_rect", { placement, rect });
}

export function undo(): Promise<Applied | null> {
  return invoke<Applied | null>("undo");
}

export function redo(): Promise<Applied | null> {
  return invoke<Applied | null>("redo");
}

export function restackPlacements(
  placements: Id[],
  toFront: boolean,
): Promise<Applied> {
  return invoke<Applied>("restack_placements", { placements, toFront });
}

export function replaceImage(object: Id, assetId: string): Promise<Applied> {
  return invoke<Applied>("replace_image", { object, assetId });
}

export function convertToProject(placement: Id): Promise<Applied> {
  return invoke<Applied>("convert_to_project", { placement });
}

export function reorderPlacements(
  moves: PlacementMove[],
  above: Id | null,
): Promise<Applied> {
  return invoke<Applied>("reorder_placements", { moves, above });
}

export function convertToSpace(placement: Id): Promise<Applied> {
  return invoke<Applied>("convert_to_space", { placement });
}

export function deletePlacements(placements: Id[]): Promise<Applied> {
  return invoke<Applied>("delete_placements", { placements });
}

export function dissolveSpace(placement: Id): Promise<Applied> {
  return invoke<Applied>("dissolve_space", { placement });
}

export function setPlacementRotation(
  placement: Id,
  degrees: number,
): Promise<Applied> {
  return invoke<Applied>("set_placement_rotation", { placement, degrees });
}

export function setPlacementCrop(
  placement: Id,
  crop: Crop | null,
): Promise<Applied> {
  return invoke<Applied>("set_placement_crop", { placement, crop });
}

export function settlePlacements(
  changes: { placement: Id; rect: Rect; rotation: number }[],
): Promise<Applied> {
  return invoke<Applied>("settle_placements", { changes });
}

export function createContent(
  parent: Id,
  kind: "text" | "drawing" | "shape" | "comment",
  title: string,
  data: string,
  rect: Rect,
): Promise<Applied> {
  return invoke<Applied>("create_content", { parent, kind, title, data, rect });
}

export function setObjectData(object: Id, data: string): Promise<Applied> {
  return invoke<Applied>("set_object_data", { object, data });
}

export function stackPlacements(changes: PlacementRect[]): Promise<Applied> {
  return invoke<Applied>("stack_placements", { changes });
}

export function createProject(title: string): Promise<Applied> {
  return invoke<Applied>("create_project", { title });
}

export function deleteProject(project: Id): Promise<Applied> {
  return invoke<Applied>("delete_project", { project });
}

/** Puts the tag with this name on the objects, creating the tag if it does not exist yet. */
export function addTag(name: string, objects: Id[]): Promise<Applied> {
  return invoke<Applied>("add_tag", { name, objects });
}

export function removeTag(tag: Id, objects: Id[]): Promise<Applied> {
  return invoke<Applied>("remove_tag", { tag, objects });
}

export function createTag(name: string): Promise<Applied> {
  return invoke<Applied>("create_tag", { name });
}

export function renameTag(tag: Id, name: string): Promise<Applied> {
  return invoke<Applied>("rename_tag", { tag, name });
}

export function deleteTag(tag: Id): Promise<Applied> {
  return invoke<Applied>("delete_tag", { tag });
}
