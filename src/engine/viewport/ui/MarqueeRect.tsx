import type { Rect } from "@/domain/canvas/space";

/** The selection rectangle being dragged, in screen pixels. */
export function MarqueeRect({ marquee }: { marquee: Rect }) {
  return (
    <div
      className="pointer-events-none absolute border border-blue-500 bg-blue-500/10"
      style={{
        left: marquee.x,
        top: marquee.y,
        width: marquee.width,
        height: marquee.height,
      }}
    />
  );
}
