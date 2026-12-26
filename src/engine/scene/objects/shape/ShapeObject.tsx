import { memo } from "react";
import {
  shapePath,
  shapeStroke,
  type ShapeData,
} from "@/domain/canvas/shapes";
import type { Rect } from "@/domain/canvas/space";
import { useDefaultColors } from "@/engine/scene/defaultColors";

function ShapeObject({
  rect,
  data,
  rotation = 0,
}: {
  rect: Rect;
  data: ShapeData;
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
      viewBox={`0 0 ${rect.width} ${rect.height}`}
      preserveAspectRatio="none"
    >
      <path
        d={shapePath(data, rect.width, rect.height)}
        fill={data.fill ?? "none"}
        stroke={colors.stroke(data.color)}
        strokeWidth={shapeStroke(data, rect.width, rect.height)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default memo(ShapeObject);
