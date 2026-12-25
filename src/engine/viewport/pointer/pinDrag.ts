import type { Rect } from "@/domain/canvas/space";
import type { DragState } from "@/engine/viewport/interactionTypes";
import { useCommentStore } from "@/stores/canvas/comments";
import { useLibraryStore } from "@/stores/library/library";

/**
 * Selected comment pins that travel with a move drag. Each is kept as an offset from one dragged
 * item, measured in that item's size, so zooming or gliding into a space mid-drag needs no
 * extra bookkeeping: the pins follow the item.
 */
export function pinsFor(ids: string[], anchor: string, from: Rect) {
  const { objects, placements } = useLibraryStore.getState().library;
  const offsets = ids.flatMap((id) => {
    const placement = placements[Number(id)];
    if (!placement || objects[placement.object]?.kind !== "comment") return [];
    return [
      {
        id,
        dx: (placement.rect.x - from.x) / from.width,
        dy: (placement.rect.y - from.y) / from.height,
      },
    ];
  });
  return offsets.length > 0 ? { anchor, offsets } : undefined;
}

/** Where the dragged pins are now. */
export function pinRects(drag: DragState): Record<string, Rect> {
  const rect = drag.pins && drag.rects[drag.pins.anchor];
  if (!drag.pins || !rect) return {};
  return Object.fromEntries(
    drag.pins.offsets.map(({ id, dx, dy }) => [
      id,
      {
        x: rect.x + dx * rect.width,
        y: rect.y + dy * rect.height,
        width: 1,
        height: 1,
      },
    ]),
  );
}

/** Shows the pins where the drag has them. A link or copy drag leaves them where they were. */
export function previewPins(drag: DragState, linking: boolean) {
  if (!drag.pins) return;
  useCommentStore.getState().setMoving(linking ? null : pinRects(drag));
}
