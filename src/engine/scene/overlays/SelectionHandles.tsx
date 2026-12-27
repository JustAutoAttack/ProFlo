import { HANDLE_PX, visibleHandles } from "@/engine/geometry/items";
import type { Rect } from "@/domain/canvas/space";
import { ROTATE_KNOB_PX, ROTATE_STEM_PX } from "@/engine/geometry/constants";
import { registerSelectionHandlesElement } from "@/engine/scene/objects/draggedElements";

interface Props {
  rect: Rect;
  degrees: number;
  zoom: number;
  color: string;
  group?: boolean;
}

export function SelectionHandles({
  rect: r,
  degrees,
  zoom: z,
  color,
  group,
}: Props) {
  const stem = ROTATE_STEM_PX / z;
  const knob = ROTATE_KNOB_PX / z;

  const local = {
    x: 0,
    y: 0,
    width: r.width,
    height: r.height,
  };

  const style = {
    left: r.x,
    top: r.y,
    width: r.width,
    height: r.height,
    transform: `rotate(${degrees}deg)`,
    transformOrigin: "center",
  };

  return (
    <div
      ref={registerSelectionHandlesElement}
      className="pointer-events-none absolute"
      data-frame={group ? degrees : 0}
      style={style}
    >
      {group ? (
        <div
          className="absolute inset-0"
          style={{
            boxShadow: `0 0 0 ${1 / z}px ${color}`,
          }}
        />
      ) : (
        <>
          <div
            className="absolute"
            style={{
              left: "50%",
              bottom: "100%",
              width: 2,
              height: ROTATE_STEM_PX,
              marginLeft: -1,
              transformOrigin: "50% 100%",
              transform: `scale(${1 / z})`,
              backgroundColor: color,
            }}
          />

          <div
            className="absolute rounded-full bg-white"
            style={{
              left: "50%",
              bottom: "100%",
              width: ROTATE_KNOB_PX,
              height: ROTATE_KNOB_PX,
              marginLeft: -ROTATE_KNOB_PX / 2,
              transformOrigin: "50% 100%",
              transform: `translateY(${-(stem - knob / 2)}px) scale(${1 / z})`,
              boxSizing: "border-box",
              boxShadow: `inset 0 0 0 ${2 / z}px ${color}`,
            }}
          />
        </>
      )}

      {visibleHandles(local, z).map((id) => {
        const horizontal = id.includes("w")
          ? "0%"
          : id.includes("e")
            ? "100%"
            : "50%";

        const vertical = id.includes("n")
          ? "0%"
          : id.includes("s")
            ? "100%"
            : "50%";

        return (
          <div
            key={id}
            className="absolute"
            style={{
              left: horizontal,
              top: vertical,
              width: HANDLE_PX,
              height: HANDLE_PX,
              transform: `translate(-50%, -50%) scale(${1 / z})`,
              backgroundColor: color,
            }}
          />
        );
      })}
    </div>
  );
}
