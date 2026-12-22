import type { Rect, SpaceItem } from "@/domain/canvas/space";
import { gradientBorder } from "./gradientBorder";

interface Props {
  items: SpaceItem[];
  rects: Rect[];
  selected: string[];
  rotOf: (item: SpaceItem) => number;
  zoom: number;
  flat: string | null;
}

/** The outline around every selected item. */
export function SelectionOutlines({
  items,
  rects,
  selected,
  rotOf,
  zoom,
  flat,
}: Props) {
  return (
    <>
      {items.map((item, i) =>
        selected.includes(item.id) ? (
          <div
            key={item.id}
            className="pointer-events-none absolute"
            style={{
              left: rects[i].x,
              top: rects[i].y,
              width: rects[i].width,
              height: rects[i].height,
              transform: rotOf(item) ? `rotate(${rotOf(item)}deg)` : undefined,
              ...gradientBorder(2 / zoom, flat),
            }}
          />
        ) : null,
      )}
    </>
  );
}
