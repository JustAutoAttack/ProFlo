import type { Id } from "@/domain/library/library";
import { DEFAULT_TEXT } from "@/domain/canvas/annotations";
import type { Point } from "@/engine/camera/camera";
import { settleNew } from "@/engine/viewport/settleNew";
import { useLibraryStore } from "@/stores/library/library";

export const DOCUMENT_TYPES = ".txt,.md,.markdown,.csv,.log,.json";
const MAX_BYTES = 200_000;

export const isDocument = (file: File) =>
  DOCUMENT_TYPES.split(",").some((ext) =>
    file.name.toLowerCase().endsWith(ext),
  );

/** Copies each text file into its own document object. Returns the names it skipped. */
export async function importDocuments(
  files: File[],
  canvasId: string,
  parent: Id,
  at: Point,
  zoom: number,
): Promise<string[]> {
  const size = 14 / zoom;
  const width = size * 28;
  const height = size * 36;
  const skipped: string[] = [];
  let column = 0;

  for (const file of files) {
    if (file.size > MAX_BYTES) {
      skipped.push(file.name);
      continue;
    }
    const data = {
      ...DEFAULT_TEXT,
      doc: file.name,
      text: (await file.text()).replace(/\r\n/g, "\n"),
      size,
      autoFit: false,
      fill: "#ffffff",
      showFill: true,
      showStroke: true,
    };
    const corner = { x: at.x + column * width * 1.05, y: at.y };
    const placement = await useLibraryStore
      .getState()
      .createContent(parent, "text", file.name, JSON.stringify(data), {
        ...corner,
        width,
        height,
      });
    if (placement === null) continue;
    // All turn about the drop point, so a row of them stays a row on screen
    await settleNew(canvasId, [placement], at);
    column += 1;
  }
  return skipped;
}
