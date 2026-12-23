import { strokePath } from "@/domain/canvas/annotations";
import type { Point } from "@/engine/camera/camera";

interface Props {
  points: Point[];
  color: string;
  size: number;
  zoom: number;
}

/** The brush stroke being drawn right now. */
export function LiveStroke({ points, color, size, zoom }: Props) {
  return (
    <svg
      className="pointer-events-none absolute top-0 left-0 overflow-visible"
      width={1}
      height={1}
    >
      <path
        d={strokePath(points.flatMap((point) => [point.x, point.y]))}
        fill="none"
        stroke={color}
        strokeWidth={size / zoom}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
