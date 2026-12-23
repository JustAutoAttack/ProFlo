import type { Rect } from "@/domain/canvas/space";

export type PackedThumbnail = { rects: Rect[]; width: number; height: number };

/**
 * Packs items into a tidy block in justified rows, keeping each item's aspect ratio.
 * Returns one rect per aspect, in the same order. This is the simple stand-in for the
 * layout features planned for phase 8.
 */
export function packThumbnail(
  aspects: number[],
  gap = 6,
  rowHeight = 100,
  targetAspect = 1.5,
): PackedThumbnail {
  if (aspects.length === 0) return { rects: [], width: 1, height: 1 };

  const widths = aspects.map((a) => a * rowHeight);
  const area = widths.reduce((sum, w) => sum + w * rowHeight, 0);
  const targetWidth = Math.sqrt(area * targetAspect);

  // Break into rows, ending each row where it lands closest to the target width
  const rows: number[][] = [];
  let row: number[] = [];
  let rowWidth = 0;
  aspects.forEach((_, i) => {
    if (
      row.length > 0 &&
      Math.abs(rowWidth + gap + widths[i] - targetWidth) >
        Math.abs(rowWidth - targetWidth)
    ) {
      rows.push(row);
      row = [];
      rowWidth = 0;
    }
    rowWidth += (row.length > 0 ? gap : 0) + widths[i];
    row.push(i);
  });
  if (row.length > 0) rows.push(row);

  const rects: Rect[] = new Array(aspects.length);
  let y = 0;
  for (const members of rows) {
    const sum = members.reduce((s, i) => s + widths[i], 0);
    const available = targetWidth - gap * (members.length - 1);
    const k = Math.min(available / sum, 1.6); // do not blow up a short last row
    const used = sum * k + gap * (members.length - 1);
    let x = (targetWidth - used) / 2;
    for (const i of members) {
      rects[i] = { x, y, width: widths[i] * k, height: rowHeight * k };
      x += widths[i] * k + gap;
    }
    y += rowHeight * k + gap;
  }
  return { rects, width: targetWidth, height: y - gap };
}
