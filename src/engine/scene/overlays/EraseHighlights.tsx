import { memo, useMemo } from "react";
import DrawingHighlight from "@/engine/scene/overlays/DrawingHighlight";
import type { Rect, SpaceItem } from "@/domain/canvas/space";

interface Props {
  items: SpaceItem[];
  rects: Rect[];
  erasing: string[];
  rotOf: (item: SpaceItem) => number;
  zoom: number;
}

function EraseHighlightsImpl({ items, rects, erasing, rotOf, zoom }: Props) {
  const indexById = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < items.length; i++) map.set(items[i].id, i);
    return map;
  }, [items]);

  const erasingSet = useMemo(() => new Set(erasing), [erasing]);

  if (erasingSet.size === 0) return null;

  return (
    <>
      {[...erasingSet].map((id) => {
        const i = indexById.get(id);
        if (i === undefined) return null;

        const item = items[i];
        const rect = rects[i];
        const rotation = rotOf(item);

        if (item.kind === "drawing") {
          return (
            <DrawingHighlight
              key={`erase-${id}`}
              rect={rect}
              data={item.drawing}
              rotation={rotation}
              zoom={zoom}
            />
          );
        }

        return (
          <div
            key={`erase-${id}`}
            className="pointer-events-none absolute"
            style={{
              left: rect.x,
              top: rect.y,
              width: rect.width,
              height: rect.height,
              transform: rotation ? `rotate(${rotation}deg)` : undefined,
              backgroundColor: "hsl(0 80% 55% / 0.35)",
              boxShadow: `0 0 0 ${1.5 / zoom}px hsl(0 80% 55%)`,
            }}
          />
        );
      })}
    </>
  );
}

export const EraseHighlights = memo(EraseHighlightsImpl);
