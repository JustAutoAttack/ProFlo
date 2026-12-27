import { pinRects } from "@/engine/viewport/pointer/pinDrag";
import { useCommentStore } from "@/stores/canvas/comments";
import { sameRect } from "@/engine/geometry/items";
import { useErasingStore } from "@/engine/scene/erasing";
import { useLibraryStore } from "@/stores/library/library";
import type { ViewportController } from "@/engine/viewport/controller";
import { finishStroke } from "@/engine/viewport/tools/brushTool";
import {
  flushMarqueeSelection,
  flushPendingDragUpdate,
} from "@/engine/viewport/pointer/onPointerMove";
import { dropOnCanvas } from "./dropOnCanvas";
import { endShape } from "@/engine/viewport/tools/shapeTool";
import { hideDropGhost } from "./dropGhost";
import {
  restoreDraggedRects,
  rotationsOf,
} from "@/engine/scene/objects/draggedElements";

export function endPointer(c: ViewportController) {
  const {
    eraseRef,
    lastEraseRef,
    brushRef,
    rotateRef,
    lastPointer,
    marqueeRef,
    hoverRef,
    linkRef,
    dragRef,
    selectedRef,
    select,
    setErasing,
    setGrabbing,
    setRotPreview,
    setMarquee,
    setHoverId,
    setLinking,
    setDrag,
    setCarry,
  } = c;

  const erase = eraseRef.current;

  if (erase) {
    eraseRef.current = null;
    lastEraseRef.current = null;

    const ids = [...erase];

    if (ids.length === 0) {
      setErasing([]);
      useErasingStore.getState().set([]);
      return;
    }

    void useLibraryStore
      .getState()
      .deleteItems(ids)
      .then(() => {
        setErasing([]);
        useErasingStore.getState().set([]);
        select(selectedRef.current.filter((id) => !erase.has(id)));
      });

    return;
  }

  setGrabbing(false);

  if (endShape(c)) return;

  const stroke = brushRef.current;

  if (stroke) {
    brushRef.current = null;
    lastPointer.current = null;
    finishStroke(c, stroke.points);
    return;
  }

  const turning = rotateRef.current;

  if (turning) {
    rotateRef.current = null;
    lastPointer.current = null;

    void useLibraryStore
      .getState()
      .setRotation(turning.id, turning.degrees)
      .then(() => setRotPreview(null));

    return;
  }

  lastPointer.current = null;

  // Apply the latest pointer position before reading the final drag rectangles.
  flushPendingDragUpdate();
  hideDropGhost();

  flushMarqueeSelection();
  marqueeRef.current = null;
  setMarquee(null);

  window.clearTimeout(hoverRef.current.timer);
  hoverRef.current = { id: null, timer: 0 };
  setHoverId(null);

  const linkMode = linkRef.current;
  linkRef.current = false;

  const dragging = dragRef.current;
  dragRef.current = null;

  if (!dragging) {
    setLinking(false);
    return;
  }

  const { setMoving } = useCommentStore.getState();

  if (dragging.suspended) {
    setMoving(null);
    setLinking(false);
    setDrag(null);
    setCarry(null);
    return;
  }

  if (!linkMode && dropOnCanvas(c, dragging)) {
    setMoving(null);
    restoreDraggedRects(dragging.origins, rotationsOf(dragging.carried));
    setLinking(false);
    return;
  }

  const cross = dragging.space !== dragging.fromSpace;

  const changed = Object.entries(dragging.rects).filter(
    ([id, rect]) => cross || !sameRect(rect, dragging.origins[id]),
  );

  // Only moves write to the DOM directly; a resize is undone by clearing `drag`
  const restore = () => {
    if (dragging.mode === "move") {
      restoreDraggedRects(dragging.origins, rotationsOf(dragging.carried));
    }
  };

  if (changed.length === 0) {
    setMoving(null);
    restore();
    setLinking(false);
    setDrag(null);
    setCarry(null);
    return;
  }

  const library = useLibraryStore.getState();

  if (linkMode) {
    setMoving(null);
    const place = linkMode === "copy" ? library.copyItems : library.linkItems;

    void place(
      changed.map(([id, rect]) => ({
        placement: id,
        space: dragging.space,
        rect,
      })),
    ).then((created) => {
      // `linking` stays on until here, so the originals never jump to the drop
      // point. A link drag writes nothing to the DOM, so there is no restore.
      if (created.length > 0) select(created.map(String));
      setLinking(false);
      setDrag(null);
      setCarry(null);
    });

    return;
  }

  setLinking(false);

  // Pins go in the same call as the items, so one undo takes all of them back
  const moved = [...changed, ...Object.entries(pinRects(dragging))];

  const done = cross
    ? library.moveItems(
        moved.map(([id, rect]) => ({
          placement: id,
          space: dragging.space,
          rect,
        })),
      )
    : library.setRects(
        moved.map(([id, rect]) => ({
          placement: id,
          rect,
        })),
      );

  void done.then(() => {
    setMoving(null);
    setDrag(null);
    setCarry(null);
  });
}
