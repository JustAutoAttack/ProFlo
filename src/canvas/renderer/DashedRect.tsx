type Props = {
  /** Size of the rectangle, in the units of the canvas (world units). */
  width: number;
  height: number;
  color: string;
  /** Line width and dash lengths are in screen pixels, whatever the zoom. */
  strokeWidth?: number;
  dash?: string;
  /** Distance outside the rectangle, in world units. */
  pad?: number;
  /** Corner radius, in world units. */
  radius?: number;
};

/**
 * A dashed outline whose thickness does not change with the camera. CSS borders and outlines
 * are rounded to whole pixels before the camera scale is applied, so they wobble; a
 * non-scaling SVG stroke does not.
 */
export function DashedRect({
  width,
  height,
  color,
  strokeWidth = 1.5,
  dash = "6 4",
  pad = 0,
  radius = 0,
}: Props) {
  return (
    <svg
      className="pointer-events-none absolute overflow-visible"
      style={{ left: -pad, top: -pad }}
      width={width + 2 * pad}
      height={height + 2 * pad}
    >
      <rect
        x={0}
        y={0}
        width={width + 2 * pad}
        height={height + 2 * pad}
        rx={radius}
        fill="none"
        style={{ stroke: color }}
        strokeWidth={strokeWidth}
        strokeDasharray={dash}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
