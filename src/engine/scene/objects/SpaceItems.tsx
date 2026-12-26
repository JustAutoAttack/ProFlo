import { memo, useContext, useMemo } from "react";
import type { Rect, Space, SpaceItem } from "@/domain/canvas/space";
import { parseDrawing, parseText } from "@/domain/canvas/annotations";
import { useFiltered } from "@/stores/library/filter";
import { useErasingStore } from "@/engine/scene/erasing";
import { useLibraryStore } from "@/stores/library/library";
import DrawingObject from "./drawing/DrawingObject";
import ShapeObject from "./shape/ShapeObject";
import { parseShape } from "@/domain/canvas/shapes";
import ImageObject from "./image/ImageObject";
import { ObjectName } from "./ObjectName";
import { EditingContext } from "./text/editingContext";
import {
  isOffScreen,
  toScreen,
  type RenderContext,
} from "@/engine/scene/renderContext";
import { SpaceFrame } from "./space/SpaceFrame";
import TextObject from "./text/TextObject";
import { useTextDraftStore } from "@/stores/canvas/textDraft";
import { titleColor } from "@/engine/scene/spaceStyle";
import { registerDraggedElement } from "./draggedElements";
import { unfoldAmount } from "@/engine/camera/unfold";

const FLAGGED_OPACITY = 0.15;

type Library = ReturnType<typeof useLibraryStore.getState>["library"];

type ItemViewProps = {
  space: Space;
  item: SpaceItem;
  rect: Rect;
  ctx: RenderContext;
  level: number;
  library: Library;
  erasing: boolean;
  flagged: boolean;
};

/**
 * Panning alone changes nothing inside an object unless it enters or leaves the
 * screen. Space frames use the whole camera, so they always redraw.
 */
function sameOnScreen(prev: ItemViewProps, next: ItemViewProps): boolean {
  const a = prev.ctx.view;
  const b = next.ctx.view;
  if (a === b) return true;
  if (a.zoom !== b.zoom) return false;
  const screen = toScreen(next.rect, b);
  const wasOff = isOffScreen(toScreen(prev.rect, a), prev.ctx.viewport);
  const isOff = isOffScreen(screen, next.ctx.viewport);
  if (wasOff !== isOff) return false;
  // A space still showing its preview does not change as it slides. An unfolding one does.
  return (
    isOff ||
    next.item.kind !== "space" ||
    unfoldAmount(screen.width, screen.height, next.ctx.viewport) === 0
  );
}

/** True when an item would be drawn exactly as before. */
function sameItemView(prev: ItemViewProps, next: ItemViewProps): boolean {
  if (
    prev.item !== next.item ||
    prev.rect !== next.rect ||
    prev.level !== next.level ||
    prev.erasing !== next.erasing ||
    prev.flagged !== next.flagged ||
    prev.ctx.viewport !== next.ctx.viewport ||
    titleColor(prev.space) !== titleColor(next.space) ||
    !sameOnScreen(prev, next)
  ) {
    return false;
  }

  // A frame draws its whole child space, so any library change can affect it.
  // Other items only depend on themselves and their picture.
  if (next.item.kind === "space") {
    return prev.library === next.library && prev.ctx.store === next.ctx.store;
  }
  const objectOf = ({ library, item }: ItemViewProps) =>
    library.objects[library.placements[item.id]?.object ?? ""];
  if (objectOf(prev) !== objectOf(next)) return false;
  return (
    (next.item.kind !== "image" && next.item.kind !== "document") ||
    prev.ctx.store.assets[next.item.assetId] ===
      next.ctx.store.assets[next.item.assetId]
  );
}

const SpaceItemView = memo(function SpaceItemView({
  space,
  item,
  rect,
  ctx,
  level,
  library,
  erasing,
  flagged,
}: ItemViewProps) {
  const localRect = useMemo(
    () => ({ x: 0, y: 0, width: rect.width, height: rect.height }),
    [rect.width, rect.height],
  );

  // A frame draws in its own coordinates, so its camera moves with it.
  // Without this, it and its contents are wrongly treated as off screen.
  const frameCtx = useMemo(
    () => ({
      ...ctx,
      view: {
        ...ctx.view,
        x: ctx.view.x + rect.x * ctx.view.zoom,
        y: ctx.view.y + rect.y * ctx.view.zoom,
      },
    }),
    [ctx, rect.x, rect.y],
  );

  const placement = library.placements[item.id];
  const object = placement ? library.objects[placement.object] : undefined;
  const raw = object && "data" in object ? object.data : undefined;

  // The saved data wins. The item's own copy is only a fallback, and leaving it
  // null otherwise means that moving an item does not parse its data again.
  const textRaw = item.kind === "text" ? raw : undefined;
  const itemText = item.kind === "text" && !textRaw ? item.text : null;
  const textData = useMemo(
    () => (textRaw ? parseText(textRaw) : itemText),
    [textRaw, itemText],
  );

  const drawingRaw = item.kind === "drawing" ? raw : undefined;
  const itemDrawing =
    item.kind === "drawing" && !drawingRaw ? item.drawing : null;
  const drawingData = useMemo(
    () => (drawingRaw ? parseDrawing(drawingRaw) : itemDrawing),
    [drawingRaw, itemDrawing],
  );

  const shapeRaw = item.kind === "shape" ? raw : undefined;
  const itemShape = item.kind === "shape" && !shapeRaw ? item.shape : null;
  const shape = useMemo(
    () => (shapeRaw ? parseShape(shapeRaw) : itemShape),
    [shapeRaw, itemShape],
  );

  // While typing: blank under this canvas's editor, and the new words everywhere else,
  // including the same item shown on another canvas
  const editedHere = useContext(EditingContext) === item.id;
  const draft = useTextDraftStore(({ draft }) =>
    item.kind === "text" && draft?.object === item.objectId
      ? draft.text
      : undefined,
  );
  const typed = editedHere ? "" : draft;

  function draw() {
    if (item.kind === "space") {
      return (
        <SpaceFrame item={item} rect={localRect} ctx={frameCtx} level={level} />
      );
    }

    if (item.kind === "image" || item.kind === "document") {
      const screenRect = toScreen(rect, ctx.view);

      if (screenRect.width < 2 || isOffScreen(screenRect, ctx.viewport)) {
        return null;
      }

      return (
        <ImageObject
          data={typeof raw === "string" ? raw : null}
          rect={localRect}
          asset={ctx.store.assets[item.assetId]}
          view={ctx.view}
          screenWidth={screenRect.width}
          rotation={item.rotation}
          crop={item.crop}
          name={level === 0 ? (object?.title ?? item.title) : undefined}
          nameColor={titleColor(space)}
        />
      );
    }

    if (item.kind === "text" && textData) {
      return (
        <>
          <TextObject
            rect={localRect}
            data={typed === undefined ? textData : { ...textData, text: typed }}
            rotation={item.rotation}
            zoom={ctx.view.zoom}
          />
          {level === 0 && object && (
            <ObjectName
              rect={localRect}
              name={object.title}
              zoom={ctx.view.zoom}
              color={titleColor(space)}
            />
          )}
        </>
      );
    }

    if (item.kind === "shape" && shape) {
      return (
        <>
          <ShapeObject
            rect={localRect}
            data={shape}
            rotation={item.rotation}
          />
          {level === 0 && object && (
            <ObjectName
              rect={localRect}
              name={object.title}
              zoom={ctx.view.zoom}
              color={titleColor(space)}
            />
          )}
        </>
      );
    }

    if (item.kind === "drawing" && drawingData) {
      return (
        <>
          <DrawingObject
            rect={localRect}
            data={drawingData}
            rotation={item.rotation}
          />
          {level === 0 && object && (
            <ObjectName
              rect={localRect}
              name={object.title}
              zoom={ctx.view.zoom}
              color={titleColor(space)}
            />
          )}
        </>
      );
    }

    return null;
  }

  const node = draw();
  if (!node) return null;

  return (
    <div
      ref={(element) => registerDraggedElement(item.id, element)}
      className="pointer-events-none absolute top-0 left-0"
      style={{
        transform: `translate(${rect.x}px, ${rect.y}px)`,
        ...(erasing
          ? { opacity: 0, transition: "opacity 260ms ease-out" }
          : flagged
            ? { opacity: FLAGGED_OPACITY }
            : {}),
      }}
    >
      {node}
    </div>
  );
}, sameItemView);

type ItemsProps = {
  space: Space;
  rects: Rect[];
  ctx: RenderContext;
  level: number;
};

function SpaceItemsImpl({ space, rects, ctx, level }: ItemsProps) {
  const library = useLibraryStore((s) => s.library);
  const flagged = useFiltered();
  const erasing = useErasingStore((state) => state.ids);
  const erasingSet = useMemo(() => new Set(erasing), [erasing]);

  return (
    <>
      {space.items.map((item, i) => {
        const rect = rects[i];
        if (!rect) return null;

        return (
          <SpaceItemView
            key={item.id}
            space={space}
            item={item}
            rect={rect}
            ctx={ctx}
            level={level}
            library={library}
            erasing={erasingSet.has(item.id)}
            flagged={flagged?.has(item.id) ?? false}
          />
        );
      })}
    </>
  );
}

export const SpaceItems = memo(SpaceItemsImpl, (prev, next) => {
  if (
    prev.space !== next.space ||
    prev.level !== next.level ||
    prev.ctx.view !== next.ctx.view ||
    prev.ctx.viewport !== next.ctx.viewport ||
    prev.ctx.store !== next.ctx.store
  ) {
    return false;
  }

  if (prev.rects === next.rects) return true;
  if (prev.rects.length !== next.rects.length) return false;

  for (let i = 0; i < prev.rects.length; i++) {
    if (prev.rects[i] !== next.rects[i]) return false;
  }

  return true;
});
