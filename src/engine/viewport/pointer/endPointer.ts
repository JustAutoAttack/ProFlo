import { sameRect } from "@/engine/geometry/items";
import { useErasingStore } from "@/engine/scene/erasing";
import { useLibraryStore } from "@/stores/library/library";
import type { ViewportController } from "@/engine/viewport/controller";
import { finishStroke } from "@/engine/viewport/tools/brushTool";
import {
  flushMarqueeSelection,
  flushPendingDragUpdate,
} from "@/engine/viewport/pointer/onPointerMove";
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
      .deleteItems(ids.map(Number))
      .then(() => {
        setErasing([]);
        useErasingStore.getState().set([]);
        select(selectedRef.current.filter((id) => !erase.has(id)));
      });

    return;
  }

  setGrabbing(false);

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
      .setRotation(Number(turning.id), turning.degrees)
      .then(() => setRotPreview(null));

    return;
  }

  lastPointer.current = null;

  // Apply the latest pointer position before reading the final drag rectangles.
  flushPendingDragUpdate();

  flushMarqueeSelection();
  marqueeRef.current = null;
  setMarquee(null);

  window.clearTimeout(hoverRef.current.timer);
  hoverRef.current = { id: null, timer: 0 };
  setHoverId(null);

  const linkMode = linkRef.current;
  linkRef.current = false;
  setLinking(false);

  const dragging = dragRef.current;
  dragRef.current = null;

  if (!dragging) return;

  if (dragging.suspended) {
    setDrag(null);
    setCarry(null);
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
    restore();
    setDrag(null);
    setCarry(null);
    return;
  }

  const library = useLibraryStore.getState();

  if (linkMode) {
    const place = linkMode === "copy" ? library.copyItems : library.linkItems;

    void place(
      changed.map(([id, rect]) => ({
        placement: Number(id),
        space: Number(dragging.space),
        rect,
      })),
    ).then((created) => {
      restore();
      setDrag(null);
      setCarry(null);

      if (!cross && created.length > 0) {
        select(created.map(String));
      }
    });

    return;
  }

  const done = cross
    ? library.moveItems(
        changed.map(([id, rect]) => ({
          placement: Number(id),
          space: Number(dragging.space),
          rect,
        })),
      )
    : library.setRects(
        changed.map(([id, rect]) => ({
          placement: Number(id),
          rect,
        })),
      );

  void done.then(() => {
    setDrag(null);
    setCarry(null);
  });
}
