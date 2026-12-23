import { fitFontSize } from "@/engine/scene/objects/text/fitText";
import { parseDrawing, type TextData } from "@/domain/canvas/annotations";

export type DrawingData = ReturnType<typeof parseDrawing>;

/** The size the text really has (fitted or set), and that size rounded for display. */
export function shownTextSize(data: TextData, width: number, height: number) {
  const fitted = data.autoFit ? fitFontSize(data, width, height) : data.size;
  return { fitted, shown: Math.round(fitted * 10) / 10 };
}

/** The JSON to store after merging a patch into text data. */
export const patchText = (data: TextData, patch: Partial<TextData>): string =>
  JSON.stringify({ ...data, ...patch });

/** The JSON to store after applying a color or size to every stroke. */
export const patchStrokes = (
  data: DrawingData,
  patch: { color?: string; size?: number },
): string =>
  JSON.stringify({
    ...data,
    strokes: data.strokes.map((stroke) => ({ ...stroke, ...patch })),
  });
