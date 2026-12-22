import type { TextData } from "@/domain/canvas/annotations";
import type { Rect } from "@/domain/canvas/space";
import { fitFontSize } from "./fitText";
import { useDefaultColors } from "@/engine/scene/defaultColors";

export default function TextObject({
  rect,
  data,
  rotation = 0,
}: {
  rect: Rect;
  data: TextData;
  rotation?: number;
}) {
  const colors = useDefaultColors();
  const size = data.autoFit
    ? fitFontSize(data, rect.width, rect.height)
    : data.size;
  return (
    <div
      className="pointer-events-none absolute overflow-hidden"
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        boxSizing: "border-box",
        padding: size * 0.3,
        fontSize: size,
        lineHeight: 1.3,
        color: colors.text(data.color),
        fontWeight: data.bold ? 700 : 400,
        fontStyle: data.italic ? "italic" : "normal",
        textAlign: data.align,
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
        backgroundColor: data.showFill ? colors.fill(data.fill) : undefined,
        border: data.showStroke
          ? `${Math.max(size * 0.06, 0.5)}px solid ${colors.outline(data.stroke)}`
          : undefined,
        borderRadius: size * 0.2,
        transform: rotation ? `rotate(${rotation}deg)` : undefined,
        transformOrigin: "center",
      }}
    >
      {data.text}
    </div>
  );
}
