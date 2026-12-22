import type { Rect } from "@/domain/canvas/space";

interface Props {
  rect: Rect | null;
  zoom: number;
  color: string;
}

/** Lights up the space a dragged item is hovering over, before it opens. */
export function HoverHighlight({ rect, zoom, color }: Props) {
  if (!rect) return null;
  return (
    <div
      className="pointer-events-none absolute"
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        boxShadow: `inset 0 0 0 ${3 / zoom}px ${color}`,
        backgroundColor: "hsl(215 90% 55% / 0.12)",
      }}
    />
  );
}
