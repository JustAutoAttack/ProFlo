import { memo } from "react";
import { strokePath, type DrawingData } from "@/domain/canvas/annotations";
import type { Rect } from "@/domain/canvas/space";
import { useDefaultColors } from "@/engine/scene/defaultColors";

function DrawingObject({
  rect,
  data,
  rotation = 0,
}: {
  rect: Rect;
  data: DrawingData;
  rotation?: number;
}) {
  const colors = useDefaultColors();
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
      }}
      viewBox={`0 0 ${data.width} ${data.height}`}
      preserveAspectRatio="none"
    >
      {data.strokes.map((stroke, i) => (
        <path
          key={i}
          d={strokePath(stroke.points)}
          fill="none"
          stroke={colors.stroke(stroke.color)}
          strokeWidth={stroke.size}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

export default memo(DrawingObject);
