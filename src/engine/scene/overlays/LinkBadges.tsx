import { memo, useMemo } from "react";
import { Link2 } from "lucide-react";
import { DashedRect } from "@/engine/scene/overlays/DashedRect";
import type { Rect, SpaceItem } from "@/domain/canvas/space";
import { LINK_COLOR } from "./constants";
import { registerDraggedElement } from "@/engine/scene/objects/draggedElements";

interface Props {
  items: SpaceItem[];
  rects: Rect[];
  linked: Set<string>;
  rotOf: (item: SpaceItem) => number;
  zoom: number;
}

function LinkBadgesImpl({ items, rects, linked, rotOf, zoom }: Props) {
  const indexById = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < items.length; i++) map.set(items[i].id, i);
    return map;
  }, [items]);

  if (linked.size === 0) return null;

  return (
    <>
      {[...linked].map((id) => {
        const i = indexById.get(id);
        if (i === undefined) return null;

        const item = items[i];
        const rect = rects[i];
        const rotation = rotOf(item);

        return (
          <div
            key={`link-${id}`}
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
            <DashedRect
              width={rect.width}
              height={rect.height}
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
        );
      })}
    </>
  );
}

export const LinkBadges = memo(LinkBadgesImpl);
