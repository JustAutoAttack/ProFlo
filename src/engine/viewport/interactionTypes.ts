import type { Id } from "@/domain/library/library";
import type { Point } from "@/engine/camera/camera";
import type { HandleId } from "@/engine/geometry/items";
import type { Rect, SpaceItem } from "@/domain/canvas/space";

export type DragState = {
  /** Rotation of the single item being resized (0 for move/group). */
  turn?: number;
  mode: "move" | "resize";
  /** Which handle a resize started from. */
  handle?: HandleId;
  /** The box around the selection, set when several items are resized together. */
  box?: Rect;
  start: Point;
  origins: Record<string, Rect>;
  rects: Record<string, Rect>;
  /** The space the drag started in, the one it is in now, and the items being carried. */
  fromSpace: string;
  space: string;
  carried: SpaceItem[];
  /** Comment pins moving along, as offsets from the dragged item `anchor`. */
  pins?: {
    anchor: string;
    offsets: { id: string; dx: number; dy: number }[];
  };
  /** Last pointer position in client coordinates, for drops on another canvas. */
  client?: Point;
  /** Last pointer position on screen. */
  screen: Point;
  /** True while the view glides into a space, when the drag waits. */
  suspended: boolean;
};
export type Menu = {
  x: number;
  y: number;
  world: Point;
  target: SpaceItem | null;
  /** Where the menu opens, when that differs from x and y because the view is turned. */
  at?: Point;
};
export type Renaming = { object: Id; title: string; x: number; y: number };
