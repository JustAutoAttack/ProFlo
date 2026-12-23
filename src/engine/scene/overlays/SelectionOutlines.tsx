import { memo, useMemo } from "react";
import type { Rect, SpaceItem } from "@/domain/canvas/space";
import { gradientEdges } from "./gradientBorder";
import { registerDraggedElement } from "@/engine/scene/objects/draggedElements";

interface Props {
  items: SpaceItem[];
  rects: Rect[];
  selected: string[];
  rotOf: (item: SpaceItem) => number;
  zoom: number;
  flat: string | null;
}

function SelectionOutlinesImpl({
  items,
  rects,
  selected,
  rotOf,
  zoom,
  flat,
}: Props) {
  const indexById = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < items.length; i++) {
      map.set(items[i].id, i);
    }
    return map;
  }, [items]);

  return (
    <>
      {selected.map((id) => {
        const i = indexById.get(id);
        if (i === undefined) return null;

        const item = items[i];
        const rect = rects[i];
        if (!rect) return null;

        const rotation = rotOf(item);

        return (
          <div
            key={id}
            ref={(element) => registerDraggedElement(id, element, "outline")}
            className="pointer-events-none absolute"
            style={{
              left: rect.x,
              top: rect.y,
              width: rect.width,
              height: rect.height,
              transform: rotation ? `rotate(${rotation}deg)` : undefined,
            }}
          >
            {gradientEdges(2 / zoom, rect, flat).map((style, edge) => (
              <div key={edge} className="absolute" style={style} />
            ))}
          </div>
        );
      })}
    </>
  );
}

export const SelectionOutlines = memo(SelectionOutlinesImpl);
