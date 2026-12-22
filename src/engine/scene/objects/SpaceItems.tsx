import type { ReactNode } from "react";
import type { Rect, Space, SpaceItem } from "@/domain/canvas/space";
import { parseDrawing, parseText } from "@/domain/canvas/annotations";
import { useFiltered } from "@/stores/library/filter";
import { useErasingStore } from "@/engine/scene/erasing";
import { useLibraryStore } from "@/stores/library/library";
import DrawingObject from "./drawing/DrawingObject";
import ImageObject from "./image/ImageObject";
import { ObjectName } from "./ObjectName";
import {
  isOffScreen,
  toScreen,
  type RenderContext,
} from "@/engine/scene/renderContext";
import { SpaceFrame } from "./space/SpaceFrame";
import TextObject from "./text/TextObject";
import { titleColor } from "@/engine/scene/spaceStyle";

/** How faint an item the search and filter bar has flagged is drawn. */
const FLAGGED_OPACITY = 0.15;

type ItemsProps = {
  space: Space;
  /** Where each item sits, in the coordinates of the view, in the order of space.items. */
  rects: Rect[];
  ctx: RenderContext;
  level: number;
};

/** Draws a space's loose items and child frames. Nothing is nested: all positions share one coordinate system. */
export function SpaceItems({ space, rects, ctx, level }: ItemsProps) {
  // Subscribed so a rename or content edit repaints the canvas at once
  const library = useLibraryStore((s) => s.library);
  // Placements the filter has flagged, or null when nothing is being filtered
  const flagged = useFiltered();
  const erasing = useErasingStore((state) => state.ids);

  function draw(item: SpaceItem, rect: Rect): ReactNode {
    if (item.kind === "space") {
      return <SpaceFrame item={item} rect={rect} ctx={ctx} level={level} />;
    }

    const placement = library.placements[Number(item.id)];
    const object = placement ? library.objects[placement.object] : undefined;

    if (item.kind === "image") {
      const s = toScreen(rect, ctx.view);
      if (s.width < 2 || isOffScreen(s, ctx.viewport)) return null;
      return (
        <ImageObject
          rect={rect}
          asset={ctx.store.assets[item.assetId]}
          view={ctx.view}
          screenWidth={s.width}
          rotation={item.rotation}
          crop={item.crop}
          name={level === 0 ? (object?.title ?? item.title) : undefined}
          nameColor={titleColor(space)}
        />
      );
    }

    if (item.kind !== "text" && item.kind !== "drawing") return null;

    const raw = object && "data" in object ? object.data : undefined;
    return (
      <>
        {item.kind === "text" ? (
          <TextObject
            rect={rect}
            data={raw ? parseText(raw) : item.text}
            rotation={item.rotation}
          />
        ) : (
          <DrawingObject
            rect={rect}
            data={raw ? parseDrawing(raw) : item.drawing}
            rotation={item.rotation}
          />
        )}
        {level === 0 && object && (
          <ObjectName
            rect={rect}
            name={object.title}
            zoom={ctx.view.zoom}
            color={titleColor(space)}
          />
        )}
      </>
    );
  }

  return (
    <>
      {space.items.map((item, i) => {
        const rect = rects[i];
        if (!rect) return null;
        const node = draw(item, rect);
        if (!node) return null;
        return (
          <div
            key={item.id}
            className="pointer-events-none absolute top-0 left-0"
            style={
              erasing.includes(item.id)
                ? { opacity: 0, transition: "opacity 260ms ease-out" }
                : flagged?.has(Number(item.id))
                  ? { opacity: FLAGGED_OPACITY }
                  : undefined
            }
          >
            {node}
          </div>
        );
      })}
    </>
  );
}
