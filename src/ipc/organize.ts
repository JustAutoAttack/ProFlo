import { invoke } from ".";
import type { Applied, Id, PlacementMove } from "@/domain/library/library";

/** Independent copies, in the spaces and places given. */
export function copyPlacements(copies: PlacementMove[]): Promise<Applied> {
  return invoke<Applied>("copy_placements", { copies });
}

/** Gives each linked placement its own independent copy of the object. */
export function makeOriginal(placements: Id[]): Promise<Applied> {
  return invoke<Applied>("make_original", { placements });
}

/** Another appearance of each object, in the spaces and places given. */
export function linkPlacements(links: PlacementMove[]): Promise<Applied> {
  return invoke<Applied>("link_placements", { links });
}

export function restoreFromTrash(
  placements: Id[],
  space: Id,
): Promise<Applied> {
  return invoke<Applied>("restore_from_trash", { placements, space });
}

export function deleteForever(placements: Id[]): Promise<Applied> {
  return invoke<Applied>("delete_forever", { placements });
}

export function emptyTrash(): Promise<Applied> {
  return invoke<Applied>("empty_trash");
}
