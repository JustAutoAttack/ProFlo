import type { Id } from "@/domain/library/library";
import { worldToScreen, type Camera } from "@/engine/camera/camera";
import { turnPoint } from "@/engine/camera/turn";
import type { Rect } from "@/domain/canvas/space";
import { useLibraryStore } from "@/stores/library/library";

/** A pin's size on screen, matching CommentsLayer. It sits above and right of its point. */
const PIN = 32;

/**
 * The comment pins in a space that the selection box touches. Pins are a fixed size on screen
 * and stay upright, so this is checked on screen rather than in the world.
 */
export function commentHits(
  space: Id,
  box: Rect,
  camera: Camera,
  turn: Parameters<typeof turnPoint>[0],
  size: Parameters<typeof turnPoint>[1],
): string[] {
  const { objects, placements } = useLibraryStore.getState().library;
  return Object.values(placements)
    .filter((placement) => {
      if (placement.space !== space) return false;
      if (objects[placement.object]?.kind !== "comment") return false;
      const at = turnPoint(turn, size, worldToScreen(camera, placement.rect));
      return (
        at.x <= box.x + box.width &&
        at.x + PIN >= box.x &&
        at.y - PIN <= box.y + box.height &&
        at.y >= box.y
      );
    })
    .map((placement) => String(placement.id));
}
