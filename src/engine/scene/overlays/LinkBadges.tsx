import { Link2 } from "lucide-react";
import { DashedRect } from "@/engine/scene/overlays/DashedRect";
import type { Rect, SpaceItem } from "@/domain/canvas/space";
import { LINK_COLOR } from "./constants";

interface Props {
  items: SpaceItem[];
  rects: Rect[];
  linked: Set<string>;
  rotOf: (item: SpaceItem) => number;
  zoom: number;
}

/** A dashed outline and a "Linked" label on every item that is a link. */
export function LinkBadges({ items, rects, linked, rotOf, zoom }: Props) {
  return (
    <>
      {items.map((item, i) =>
        linked.has(item.id) ? (
          <div
            key={`link-${item.id}`}
            className="pointer-events-none absolute"
            style={{
              left: rects[i].x,
              top: rects[i].y,
              width: rects[i].width,
              height: rects[i].height,
              transform: rotOf(item) ? `rotate(${rotOf(item)}deg)` : undefined,
            }}
          >
            <DashedRect
              width={rects[i].width}
              height={rects[i].height}
              color={LINK_COLOR}
              pad={2 / zoom}
            />
            <div
              className="absolute flex items-center whitespace-nowrap text-white"
              style={{
                left: 0,
                top: `calc(100% + ${4 / zoom}px)`,
                height: 16 / zoom,
                padding: `0 ${5 / zoom}px`,
                borderRadius: 8 / zoom,
                backgroundColor: LINK_COLOR,
                fontSize: 10 / zoom,
                gap: 3 / zoom,
              }}
            >
              <Link2 style={{ width: 10 / zoom, height: 10 / zoom }} />
              Linked
            </div>
          </div>
        ) : null,
      )}
    </>
  );
}
