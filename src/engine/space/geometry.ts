import type { Point } from "@/engine/camera/camera";
import type { SpaceItem } from "@/model/space";
import { ROTATE_KNOB_PX, ROTATE_STEM_PX } from "./constants";

/** A point turned back by the item's rotation, so it can be tested against the unturned rect. */
export function unturn(point: Point, item: SpaceItem): Point {
  const turn = item.rotation ?? 0;
  if (!turn) return point;
  const cx = item.home.x + item.home.width / 2;
  const cy = item.home.y + item.home.height / 2;
  const r = (-turn * Math.PI) / 180;
  const dx = point.x - cx;
  const dy = point.y - cy;
  return {
    x: cx + dx * Math.cos(r) - dy * Math.sin(r),
    y: cy + dx * Math.sin(r) + dy * Math.cos(r),
  };
}

/** The middle of an item's unrotated frame. */
export function itemCenter(item: SpaceItem): Point {
  return {
    x: item.home.x + item.home.width / 2,
    y: item.home.y + item.home.height / 2,
  };
}

/** True when `world` is on the item's rotation knob at this zoom. */
export function hitRotateKnob(
  item: SpaceItem,
  world: Point,
  zoom: number,
): boolean {
  const middle = itemCenter(item);
  const reach = item.home.height / 2 + ROTATE_STEM_PX / zoom;
  const radians = ((item.rotation ?? 0) * Math.PI) / 180;
  const knob = {
    x: middle.x + reach * Math.sin(radians),
    y: middle.y - reach * Math.cos(radians),
  };
  const radius = (ROTATE_KNOB_PX / 2 + 5) / zoom;
  return Math.hypot(world.x - knob.x, world.y - knob.y) <= radius;
}
