import type { DrawingData } from "@/domain/canvas/annotations";
import { strokePath } from "@/domain/canvas/annotations";
import type { Rect } from "@/domain/canvas/space";

/** The stroke itself, glowing, where the eraser is about to remove it. */
export default function DrawingHighlight({
  rect,
  data,
  rotation = 0,
  zoom,
}: {
  rect: Rect;
  data: DrawingData;
  rotation?: number;
  zoom: number;
}) {
  // Stroke widths are in the drawing's own box, which is scaled to the rect
  const scale = rect.width / Math.max(data.width, 1);
  const extra = 6 / zoom / Math.max(scale, 0.0001);
  return (
    <svg
      className="pointer-events-none absolute overflow-visible"
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        transform: rotation ? `rotate(${rotation}deg)` : undefined,
        transformOrigin: "center",
        animation: "proflo-erase 320ms ease-out forwards",
      }}
      viewBox={`0 0 ${data.width} ${data.height}`}
      preserveAspectRatio="none"
    >
      {data.strokes.map((stroke, i) => (
        <path
          key={i}
          d={strokePath(stroke.points)}
          fill="none"
          stroke="hsl(0 80% 55%)"
          strokeOpacity={0.55}
          strokeWidth={stroke.size + extra}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
