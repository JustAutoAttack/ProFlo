import { useContext } from "react";
import type { Rect } from "@/domain/canvas/space";
import { ImageNamesContext } from "./image/imageNamesContext";

/** Sizes on screen, whatever the zoom. */
const NAME_SIZE = 11;
const NAME_LINE = 18;
/** Objects narrower than this on screen are too small to label. */
const MIN_NAMED_WIDTH = 40;

export function ObjectName({
  rect,
  name,
  zoom,
  color,
}: {
  rect: Rect;
  name: string;
  zoom: number;
  color: string;
}) {
  const show = useContext(ImageNamesContext);
  if (!show || rect.width * zoom < MIN_NAMED_WIDTH) return null;
  return (
    <div
      className="pointer-events-none absolute truncate"
      style={{
        left: rect.x,
        top: rect.y - NAME_LINE / zoom,
        maxWidth: rect.width,
        fontSize: NAME_SIZE / zoom,
        lineHeight: `${NAME_LINE / zoom}px`,
        color,
        opacity: 0.75,
      }}
    >
      {name}
    </div>
  );
}
