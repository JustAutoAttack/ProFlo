import {
  HANDLE_PX,
  handlePoint,
  visibleHandles,
} from "@/engine/geometry/items";
import type { Rect } from "@/domain/canvas/space";
import { ROTATE_KNOB_PX, ROTATE_STEM_PX } from "@/engine/geometry/constants";

interface Props {
  rect: Rect;
  degrees: number;
  zoom: number;
  color: string;
  /** A box around several items: outline and corner handles only. */
  group?: boolean;
}

/** The resize handles on the selection, plus the rotation knob for a single item. */
export function SelectionHandles({
  rect: r,
  degrees,
  zoom: z,
  color,
  group,
}: Props) {
  const stem = ROTATE_STEM_PX / z;
  const knob = ROTATE_KNOB_PX / z;
  const local = { x: 0, y: 0, width: r.width, height: r.height };
  return (
    <div
      className="pointer-events-none absolute"
      style={{
        left: r.x,
        top: r.y,
        width: r.width,
        height: r.height,
        transform: `rotate(${degrees}deg)`,
        transformOrigin: "center",
      }}
    >
      {group ? (
        <div
          className="absolute inset-0"
          style={{ boxShadow: `0 0 0 ${1 / z}px ${color}` }}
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
      {visibleHandles(local, z)
        .filter((id) => !group || id.length === 2)
        .map((id) => {
          const p = handlePoint(local, id);
          return (
            <div
              key={id}
              className="absolute"
              style={{
                left: p.x,
                top: p.y,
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
