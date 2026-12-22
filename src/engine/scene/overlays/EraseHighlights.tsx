import DrawingHighlight from "@/engine/scene/overlays/DrawingHighlight";
import type { Rect, SpaceItem } from "@/domain/canvas/space";

interface Props {
  items: SpaceItem[];
  rects: Rect[];
  erasing: string[];
  rotOf: (item: SpaceItem) => number;
  zoom: number;
}

/** Marks what the eraser has passed over, until it is released. */
export function EraseHighlights({ items, rects, erasing, rotOf, zoom }: Props) {
  return (
    <>
      {items.map((item, i) =>
        erasing.includes(item.id) && item.kind === "drawing" ? (
          <DrawingHighlight
            key={`erase-${item.id}`}
            rect={rects[i]}
            data={item.drawing}
            rotation={rotOf(item)}
            zoom={zoom}
          />
        ) : erasing.includes(item.id) ? (
          <div
            key={`erase-${item.id}`}
            className="pointer-events-none absolute"
            style={{
              left: rects[i].x,
              top: rects[i].y,
              width: rects[i].width,
              height: rects[i].height,
              backgroundColor: "hsl(0 80% 55% / 0.35)",
              boxShadow: `0 0 0 ${1.5 / zoom}px hsl(0 80% 55%)`,
            }}
          />
        ) : null,
      )}
    </>
  );
}
