export const SHAPE_TYPES = ["rectangle", "ellipse", "line", "arrow"] as const;

export type ShapeType = (typeof SHAPE_TYPES)[number];

export type ShapeData = {
  type: ShapeType;
  /** The box the shape was made with. Resizing is measured against it. */
  width: number;
  height: number;
  /** The outline. Null means no outline. */
  color: string | null;
  size: number;
  /** Corner radius, rectangles only. */
  radius: number;
  /** Rectangles and ellipses only. Null means not filled. */
  fill: string | null;
};

export const SHAPE_LABEL: Record<ShapeType, string> = {
  rectangle: "Rectangle",
  ellipse: "Ellipse",
  line: "Line",
  arrow: "Arrow",
};

const HEX = /^#[0-9a-f]{6}$/i;
const positive = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 1;

export function parseShape(raw: string | null | undefined): ShapeData {
  let d: Record<string, unknown> = {};
  try {
    const value: unknown = JSON.parse(raw ?? "");
    if (typeof value === "object" && value !== null) {
      d = value as Record<string, unknown>;
    }
  } catch {
    // Damaged data draws as a plain rectangle
  }
  const color = (v: unknown) =>
    typeof v === "string" && HEX.test(v) ? v : null;
  return {
    type: SHAPE_TYPES.find((type) => type === d.type) ?? "rectangle",
    width: positive(d.width),
    height: positive(d.height),
    color: d.color === null ? null : (color(d.color) ?? "#111827"),
    radius: typeof d.radius === "number" && d.radius > 0 ? d.radius : 0,
    size: positive(d.size),
    fill: color(d.fill),
  };
}

/** The saved data of a new shape. */
export function shapeData(
  type: ShapeType,
  width: number,
  height: number,
  color: string,
  size: number,
): string {
  // As in Figma: boxes start filled with no outline, lines start as an outline only
  const closed = type === "rectangle" || type === "ellipse";
  const data: ShapeData = {
    type,
    width,
    height,
    color: closed ? null : color,
    size,
    fill: closed ? "#d9d9d9" : null,
    radius: 0,
  };
  return JSON.stringify(data);
}

type Pair = [number, number];

/**
 * The ends of a line or arrow in a box, and the two barbs of an arrow. It runs across a box
 * that was made wide, and down one that was made tall.
 */
function ends(data: ShapeData, width: number, height: number) {
  const flat = data.width >= data.height;
  const start: Pair = flat ? [0, height / 2] : [width / 2, 0];
  const end: Pair = flat ? [width, height / 2] : [width / 2, height];
  // Follows the thickness, not the length, so a long arrow keeps a normal head
  const head = Math.min(data.size * 5, (flat ? width : height) / 2);
  const left: Pair = flat
    ? [end[0] - head, end[1] - head * 0.6]
    : [end[0] - head * 0.6, end[1] - head];
  const right: Pair = flat
    ? [end[0] - head, end[1] + head * 0.6]
    : [end[0] + head * 0.6, end[1] - head];
  return { start, end, left, right };
}

/** The SVG path of a shape filling a box of this size. */
export function shapePath(
  data: ShapeData,
  width: number,
  height: number,
): string {
  if (data.type === "rectangle") {
    const r = Math.min(data.radius, width / 2, height / 2);
    if (!r) return `M0 0 H${width} V${height} H0 Z`;
    const arc = (x: number, y: number) => `A${r} ${r} 0 0 1 ${x} ${y}`;
    return `M${r} 0 H${width - r} ${arc(width, r)} V${height - r} ${arc(width - r, height)} H${r} ${arc(0, height - r)} V${r} ${arc(r, 0)} Z`;
  }
  if (data.type === "ellipse") {
    const rx = width / 2;
    const ry = height / 2;
    return `M0 ${ry} A${rx} ${ry} 0 1 0 ${width} ${ry} A${rx} ${ry} 0 1 0 0 ${ry} Z`;
  }
  const { start, end, left, right } = ends(data, width, height);
  const shaft = `M${start.join(" ")} L${end.join(" ")}`;
  if (data.type === "line") return shaft;
  return `${shaft} M${left.join(" ")} L${end.join(" ")} L${right.join(" ")}`;
}

/** The outline's thickness. It stays the same when the shape is resized. */
export function shapeStroke(data: ShapeData): number {
  return data.color === null ? 0 : data.size;
}

/**
 * True if a point, measured from the box's top left before any turn, is within `reach` of the
 * outline, or inside a filled shape.
 */
export function shapeContains(
  data: ShapeData,
  width: number,
  height: number,
  x: number,
  y: number,
  reach: number,
): boolean {
  const near = reach + shapeStroke(data) / 2;

  if (data.type === "rectangle") {
    const outside =
      x < -near || y < -near || x > width + near || y > height + near;
    if (outside) return false;
    if (data.fill) return true;
    return x <= near || y <= near || x >= width - near || y >= height - near;
  }

  if (data.type === "ellipse") {
    const rx = width / 2;
    const ry = height / 2;
    const r = Math.hypot((x - rx) / rx, (y - ry) / ry);
    const slack = near / Math.min(rx, ry);
    return data.fill ? r <= 1 + slack : Math.abs(r - 1) <= slack;
  }

  const { start, end, left, right } = ends(data, width, height);
  const segments: [Pair, Pair][] = [[start, end]];
  if (data.type === "arrow") segments.push([left, end], [right, end]);
  return segments.some(([a, b]) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const length = dx * dx + dy * dy || 1;
    const t = Math.max(
      0,
      Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / length),
    );
    return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) <= near;
  });
}
