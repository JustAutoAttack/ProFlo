import { memo } from "react";
import { wrapStyle, type TextData } from "@/domain/canvas/annotations";
import type { Rect } from "@/domain/canvas/space";
import { fitFontSize } from "./fitText";
import { useDefaultColors } from "@/engine/scene/defaultColors";

/** "safe" keeps the first line in view when the words are taller than the box. */
const VERTICAL = {
  top: "flex-start",
  middle: "safe center",
  bottom: "safe flex-end",
};

function TextObject({
  rect,
  data,
  rotation = 0,
  zoom = 1,
}: {
  rect: Rect;
  data: TextData;
  rotation?: number;
  zoom?: number;
}) {
  const colors = useDefaultColors();
  const size = data.autoFit
    ? fitFontSize(data, rect.width, rect.height)
    : data.size;
  // Text laid out in tiny sizes and then scaled up looks soft, so lay it out large
  // and scale the box back down
  const k = Math.max(1, zoom);
  return (
    <div
      className="pointer-events-none absolute"
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        transform: rotation ? `rotate(${rotation}deg)` : undefined,
        transformOrigin: "center",
      }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left overflow-hidden"
        style={{
          width: rect.width * k,
          height: rect.height * k,
          transform: `scale(${1 / k})`,
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          justifyContent: VERTICAL[data.valign ?? "top"],
          padding: size * 0.3 * k,
          fontSize: size * k,
          lineHeight: 1.3,
          color: colors.text(data.color),
          fontWeight: data.bold ? 700 : 400,
          fontStyle: data.italic ? "italic" : "normal",
          textAlign: data.align,
          ...wrapStyle(data.wrap),
          backgroundColor: data.showFill ? colors.fill(data.fill) : undefined,
          border: data.showStroke
            ? `${Math.max(size * 0.06, 0.5) * k}px solid ${colors.outline(data.stroke)}`
            : undefined,
          borderRadius: size * 0.2 * k,
        }}
      >
        {data.doc && (
          <div
            style={{
              flexShrink: 0,
              fontWeight: 700,
              borderBottom: `${k}px solid currentColor`,
              marginBottom: size * 0.4 * k,
              overflow: "hidden",
              whiteSpace: "nowrap",
              textOverflow: "ellipsis",
            }}
          >
            {data.doc}
          </div>
        )}
        {data.text}
      </div>
    </div>
  );
}

export default memo(TextObject);
