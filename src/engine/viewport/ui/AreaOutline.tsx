import { DashedRect } from "@/engine/scene/overlays/DashedRect";
import { useAreaStore } from "@/stores/canvas/area";

/** The selection box that stays after a drag. Drawn in the space's own units. */
export function AreaOutline({
  canvasId,
  spaceId,
  color,
}: {
  canvasId: string;
  spaceId: string;
  color: string;
}) {
  const area = useAreaStore((state) => state.area);
  if (!area || area.canvasId !== canvasId || area.space !== spaceId) {
    return null;
  }
  const { rect, degrees } = area;
  return (
    <div
      className="pointer-events-none absolute"
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        transform: degrees ? `rotate(${degrees}deg)` : undefined,
      }}
    >
      <DashedRect width={rect.width} height={rect.height} color={color} />
    </div>
  );
}
