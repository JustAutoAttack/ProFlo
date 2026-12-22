import { DashedRect } from "@/engine/scene/overlays/DashedRect";
import { unionRect, type Rect } from "@/domain/canvas/space";
import { GROUP_COLOR } from "./constants";

interface Props {
  groupRects: Map<number, Rect[]>;
  zoom: number;
}

/** A dashed box around each group of two or more items. */
export function GroupOutlines({ groupRects, zoom }: Props) {
  return (
    <>
      {[...groupRects]
        .filter(([, list]) => list.length > 1)
        .map(([group, list]) => {
          const box = unionRect(list);
          const pad = 6 / zoom;
          return (
            <div
              key={`group-${group}`}
              className="pointer-events-none absolute"
              style={{
                left: box.x - pad,
                top: box.y - pad,
                width: box.width + 2 * pad,
                height: box.height + 2 * pad,
                opacity: 0.7,
              }}
            >
              <DashedRect
                width={box.width + 2 * pad}
                height={box.height + 2 * pad}
                color={GROUP_COLOR}
                radius={4 / zoom}
              />
            </div>
          );
        })}
    </>
  );
}
