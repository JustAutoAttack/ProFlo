/** "auto" wraps at spaces and splits only words too long for a line. */
export type TextWrap = "auto" | "words" | "none";

export type TextData = {
  /** The file name, when this text was imported as a document. */
  doc?: string;
  text: string;
  /** Font size in the space's own units. Ignored while `autoFit` is on. */
  size: number;
  /** The font size follows the box: as large as fits. */
  autoFit: boolean;
  color: string;
  bold: boolean;
  italic: boolean;
  align: "left" | "center" | "right";
  /** Left out means "auto". */
  wrap?: TextWrap;
  /** Left out means "top". */
  valign?: "top" | "middle" | "bottom";
  fill: string;
  showFill: boolean;
  stroke: string;
  showStroke: boolean;
};

export const DEFAULT_TEXT: TextData = {
  text: "",
  size: 24,
  autoFit: true,
  color: "#111827",
  bold: false,
  italic: false,
  align: "left",
  wrap: "auto",
  valign: "top",
  fill: "#fef3c7",
  showFill: false,
  stroke: "#111827",
  showStroke: false,
};

const HEX = /^#[0-9a-f]{6}$/i;
const hex = (v: unknown, fallback: string) =>
  typeof v === "string" && HEX.test(v) ? v : fallback;
const num = (v: unknown, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback;
const bool = (v: unknown, fallback: boolean) =>
  typeof v === "boolean" ? v : fallback;

/** The CSS for a wrapping choice, shared by the drawn text, the editor and the size fitting. */
export const wrapStyle = (wrap: TextWrap = "auto") => ({
  whiteSpace: wrap === "none" ? ("pre" as const) : ("pre-wrap" as const),
  overflowWrap: wrap === "auto" ? ("anywhere" as const) : ("normal" as const),
});

function parseJson(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function parseText(raw: string | null | undefined): TextData {
  const d = parseJson(raw);
  const d0 = DEFAULT_TEXT;
  return {
    ...(typeof d.doc === "string" ? { doc: d.doc } : {}),
    text: typeof d.text === "string" ? d.text : "",
    size: num(d.size, d0.size),
    // Text saved before this option existed keeps the size it had
    autoFit: bool(d.autoFit, false),
    color: hex(d.color, d0.color),
    bold: bool(d.bold, d0.bold),
    italic: bool(d.italic, d0.italic),
    align: d.align === "center" || d.align === "right" ? d.align : "left",
    wrap: d.wrap === "words" || d.wrap === "none" ? d.wrap : "auto",
    valign: d.valign === "middle" || d.valign === "bottom" ? d.valign : "top",
    fill: hex(d.fill, d0.fill),
    showFill: bool(d.showFill, d0.showFill),
    stroke: hex(d.stroke, d0.stroke),
    showStroke: bool(d.showStroke, d0.showStroke),
  };
}

/** Points are flat pairs: x0, y0, x1, y1, ... in the drawing's own box. */
export type Stroke = { color: string; size: number; points: number[] };
export type DrawingData = { width: number; height: number; strokes: Stroke[] };

export function parseDrawing(raw: string | null | undefined): DrawingData {
  const d = parseJson(raw);
  const strokes: Stroke[] = Array.isArray(d.strokes)
    ? (d.strokes as Record<string, unknown>[])
        .filter((s) => s && Array.isArray(s.points))
        .map((s) => ({
          color: hex(s.color, "#111827"),
          size: num(s.size, 1),
          points: (s.points as unknown[]).filter(
            (n): n is number => typeof n === "number" && Number.isFinite(n),
          ),
        }))
    : [];
  return { width: num(d.width, 1), height: num(d.height, 1), strokes };
}

/** A smooth path through the points. */
export function strokePath(p: number[]): string {
  if (p.length < 4) return `M${p[0] ?? 0} ${p[1] ?? 0} l0.001 0`;
  const n = p.length / 2;
  let d = `M${p[0]} ${p[1]}`;
  if (n === 2) return `${d} L${p[2]} ${p[3]}`;
  for (let i = 1; i < n - 1; i++) {
    const mx = (p[2 * i] + p[2 * i + 2]) / 2;
    const my = (p[2 * i + 1] + p[2 * i + 3]) / 2;
    d += ` Q${p[2 * i]} ${p[2 * i + 1]} ${mx} ${my}`;
  }
  return `${d} L${p[2 * n - 2]} ${p[2 * n - 1]}`;
}
