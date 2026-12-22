import type { Camera } from "@/engine/camera/camera";
import type { Size } from "@/engine/camera/rebase";
import { SpaceItems } from "@/engine/scene/objects/SpaceItems";
import type { Rect, SpaceStore } from "@/domain/canvas/space";
import { gradientBorder } from "./gradientBorder";
import type { Carry } from "@/engine/scene/carry";

interface Props {
  store: SpaceStore;
  carry: NonNullable<Carry>;
  drag: Record<string, Rect> | null;
  camera: Camera;
  size: Size;
  flat: string | null;
}

/** The items being carried into another space (or linked), drawn over the canvas. */
export function CarryGhost({ store, carry, drag, camera, size, flat }: Props) {
  return (
    <>
      <SpaceItems
        space={{ ...store.spaces[carry.from], items: carry.items }}
        rects={carry.items.map((item) => drag?.[item.id] ?? item.home)}
        ctx={{ store, view: camera, viewport: size }}
        level={0}
      />
      {carry.items.map((item) => {
        const r = drag?.[item.id] ?? item.home;
        return (
          <div
            key={`carry-${item.id}`}
            className="pointer-events-none absolute"
            style={{
              left: r.x,
              top: r.y,
              width: r.width,
              height: r.height,
              ...gradientBorder(2 / camera.zoom, flat),
            }}
          />
        );
      })}
    </>
  );
}
