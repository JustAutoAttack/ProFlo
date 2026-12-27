import type { Id } from "@/domain/library/library";
import { unionRect, type Rect } from "@/domain/canvas/space";

export type LayoutMode = "grid" | "row" | "column" | "stack";

export type LayoutItem = {
  id: Id;
  rect: Rect;
  rotation?: number | null;
  group?: Id | null;
  order?: number;
};

/** One thing to arrange: a single item, or every chosen member of a group. */
type Unit = {
  members: LayoutItem[];
  box: Rect;
  order: number;
};

const GAP = 0.1; // of the average short side, so spacing works at any depth
const STACK_STEP = 0.12;

/** The upright box around an item as it looks on screen, turned or not. */
function visibleBox({ rect, rotation }: LayoutItem): Rect {
  const radians = ((rotation ?? 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const width = rect.width * cos + rect.height * sin;
  const height = rect.width * sin + rect.height * cos;
  return {
    x: rect.x + (rect.width - width) / 2,
    y: rect.y + (rect.height - height) / 2,
    width,
    height,
  };
}

function toUnits(items: LayoutItem[]): Unit[] {
  const grouped = new Map<string, LayoutItem[]>();
  for (const item of items) {
    const key = item.group == null ? `item-${item.id}` : `group-${item.group}`;
    grouped.set(key, [...(grouped.get(key) ?? []), item]);
  }
  return [...grouped.values()].map((members) => ({
    members,
    box: unionRect(members.map(visibleBox)),
    order: Math.max(...members.map((member) => member.order ?? 0)),
  }));
}

const centerY = (unit: Unit) => unit.box.y + unit.box.height / 2;

/** Top to bottom, then left to right, treating roughly level items as one row. */
function readingOrder(units: Unit[]): Unit[] {
  const rows: Unit[][] = [];
  for (const unit of [...units].sort((a, b) => centerY(a) - centerY(b))) {
    const row = rows[rows.length - 1];
    if (row && centerY(unit) - centerY(row[0]) < row[0].box.height / 2) {
      row.push(unit);
    } else {
      rows.push([unit]);
    }
  }
  return rows.flatMap((row) => row.sort((a, b) => a.box.x - b.box.x));
}

/**
 * New rects for the items, keeping their sizes. The result starts at the top left of where
 * they were. Returns nothing when there are fewer than two things to arrange.
 */
export function autoLayout(
  items: LayoutItem[],
  mode: LayoutMode,
): { placement: Id; rect: Rect }[] {
  const units = toUnits(items);
  if (units.length < 2) return [];

  const origin = unionRect(units.map((unit) => unit.box));
  const shortSide =
    units.reduce((sum, u) => sum + Math.min(u.box.width, u.box.height), 0) /
    units.length;
  const gap = shortSide * GAP;

  const sorted =
    mode === "row"
      ? [...units].sort((a, b) => a.box.x - b.box.x)
      : mode === "column"
        ? [...units].sort((a, b) => a.box.y - b.box.y)
        : mode === "stack"
          ? [...units].sort((a, b) => a.order - b.order)
          : readingOrder(units);

  const cellWidth = Math.max(...units.map((unit) => unit.box.width));
  const cellHeight = Math.max(...units.map((unit) => unit.box.height));
  const columns = Math.ceil(Math.sqrt(units.length));
  let along = 0;

  return sorted.flatMap((unit, i) => {
    let x = origin.x;
    let y = origin.y;
    if (mode === "row") {
      x += along;
      along += unit.box.width + gap;
    } else if (mode === "column") {
      y += along;
      along += unit.box.height + gap;
    } else if (mode === "stack") {
      x += i * shortSide * STACK_STEP;
      y += i * shortSide * STACK_STEP;
    } else {
      x += (i % columns) * (cellWidth + gap) + (cellWidth - unit.box.width) / 2;
      y +=
        Math.floor(i / columns) * (cellHeight + gap) +
        (cellHeight - unit.box.height) / 2;
    }
    return unit.members.map(({ id, rect }) => ({
      placement: id,
      rect: {
        ...rect,
        x: rect.x + x - unit.box.x,
        y: rect.y + y - unit.box.y,
      },
    }));
  });
}
