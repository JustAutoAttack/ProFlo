import {
  parseDrawing,
  strokePath,
  type TextData,
} from "@/domain/canvas/annotations";
import { parseShape, shapePath, shapeStroke } from "@/domain/canvas/shapes";
import type { Rect, Space, SpaceItem, SpaceStore } from "@/domain/canvas/space";
import { isDocumentName } from "@/domain/content/documents";
import type { useDefaultColors } from "@/engine/scene/defaultColors";
import { fitFontSize } from "@/engine/scene/objects/text/fitText";
import { canvasColor, frameBorderColor } from "@/engine/scene/spaceStyle";
import { useClipboardStore } from "@/stores/canvas/clipboard";
import { useLibraryStore } from "@/stores/library/library";
import { pushEvent } from "@/stores/ui/feed";

type Colors = ReturnType<typeof useDefaultColors>;

export type Picture = {
  store: SpaceStore;
  space: Space;
  /** What to draw, bottom first. */
  items: SpaceItem[];
  /** The part of the space to draw, turned by `degrees` about its middle. */
  rect: Rect;
  degrees: number;
  /** Screen pixels per unit, the least detail to draw at. */
  zoom: number;
  colors: Colors;
};

const MAX_SIDE = 4096;

async function loadBitmap(url: string): Promise<ImageBitmap | null> {
  try {
    const response = await fetch(url);
    return await createImageBitmap(await response.blob());
  } catch {
    return null;
  }
}

/** Breaks text into lines no wider than `width`. */
function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/(\s+)/)) {
      if (line && ctx.measureText(line + word).width > width) {
        lines.push(line.trimEnd());
        line = word.trimStart();
      } else line += word;
    }
    lines.push(line);
  }
  return lines;
}

function drawText(
  ctx: CanvasRenderingContext2D,
  data: TextData,
  width: number,
  height: number,
  colors: Colors,
) {
  const size = data.autoFit ? fitFontSize(data, width, height) : data.size;
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, size * 0.2);
  if (data.showFill) {
    ctx.fillStyle = colors.fill(data.fill);
    ctx.fill();
  }
  if (data.showStroke) {
    ctx.strokeStyle = colors.outline(data.stroke);
    ctx.lineWidth = size * 0.06;
    ctx.stroke();
  }
  ctx.clip();

  const family = getComputedStyle(document.body).fontFamily;
  ctx.font = `${data.italic ? "italic " : ""}${data.bold ? 700 : 400} ${size}px ${family}`;
  ctx.fillStyle = colors.text(data.color);
  ctx.textBaseline = "middle";
  ctx.textAlign = data.align;
  const pad = size * 0.3;
  const lines = wrap(ctx, data.text, width - pad * 2);
  const step = size * 1.3;
  const spare = Math.max(0, height - pad * 2 - lines.length * step);
  const top =
    pad +
    (data.valign === "middle"
      ? spare / 2
      : data.valign === "bottom"
        ? spare
        : 0);
  const x =
    data.align === "center"
      ? width / 2
      : data.align === "right"
        ? width - pad
        : pad;
  lines.forEach((line, i) => ctx.fillText(line, x, top + step * (i + 0.5)));
}

/** Draws one item with its box's top left at the origin. */
function drawItem(
  ctx: CanvasRenderingContext2D,
  picture: Picture,
  item: SpaceItem,
  bitmap: ImageBitmap | null,
) {
  const { width, height } = item.home;
  const { colors, store } = picture;

  if (item.kind === "image" || item.kind === "document") {
    if (bitmap) {
      const crop = item.crop ?? { x: 0, y: 0, width: 1, height: 1 };
      ctx.drawImage(
        bitmap,
        crop.x * bitmap.width,
        crop.y * bitmap.height,
        crop.width * bitmap.width,
        crop.height * bitmap.height,
        0,
        0,
        width,
        height,
      );
    } else {
      ctx.fillStyle = "rgba(128,128,128,0.25)";
      ctx.fillRect(0, 0, width, height);
    }
    return;
  }

  if (item.kind === "text") {
    drawText(ctx, item.text, width, height, colors);
    return;
  }

  if (item.kind === "shape") {
    const object = useLibraryStore.getState().library.objects[item.objectId];
    const data =
      object?.kind === "shape" ? parseShape(object.data) : item.shape;
    const path = new Path2D(shapePath(data, width, height));
    if (data.fill) {
      ctx.fillStyle = data.fill;
      ctx.fill(path);
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (data.color) {
      ctx.strokeStyle = colors.stroke(data.color);
      ctx.lineWidth = shapeStroke(data);
      ctx.stroke(path);
    }
    return;
  }

  if (item.kind === "drawing") {
    const { library } = useLibraryStore.getState();
    const object = library.objects[item.objectId];
    const raw = object && "data" in object ? object.data : null;
    const data = raw ? parseDrawing(raw) : item.drawing;
    const sx = width / data.width;
    const sy = height / data.height;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.scale(sx, sy);
    for (const stroke of data.strokes) {
      ctx.strokeStyle = colors.stroke(stroke.color);
      ctx.lineWidth = stroke.size;
      ctx.stroke(new Path2D(strokePath(stroke.points)));
    }
    return;
  }

  // A space is drawn as its frame
  if (item.kind !== "space") return;
  const inner = store.spaces[item.spaceId];
  if (!inner) return;
  ctx.fillStyle = canvasColor(inner);
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = frameBorderColor(inner);
  ctx.lineWidth = Math.max(width, height) * 0.005;
  ctx.strokeRect(0, 0, width, height);
}

async function render(picture: Picture): Promise<Blob> {
  const { rect, degrees, items, store, space } = picture;

  const bitmaps = await Promise.all(
    items.map((item) => {
      if (item.kind !== "image" && item.kind !== "document") return null;
      const asset = store.assets[item.assetId];
      if (!asset || isDocumentName(asset.url)) return null;
      return loadBitmap(asset.url);
    }),
  );

  // Sharp enough for the most detailed picture, within a size the clipboard can take
  const detail = bitmaps.reduce(
    (best, bitmap, i) => {
      const item = items[i];
      if (!bitmap || (item.kind !== "image" && item.kind !== "document")) {
        return best;
      }
      const shown = bitmap.width * (item.crop?.width ?? 1);
      return Math.max(best, shown / item.home.width);
    },
    picture.zoom * (window.devicePixelRatio || 1),
  );
  const scale = Math.min(detail, MAX_SIDE / Math.max(rect.width, rect.height));

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(rect.width * scale));
  canvas.height = Math.max(1, Math.round(rect.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No drawing surface");

  ctx.fillStyle = canvasColor(space);
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  ctx.scale(scale, scale);
  ctx.translate(rect.width / 2, rect.height / 2);
  ctx.rotate((-degrees * Math.PI) / 180);
  ctx.translate(-cx, -cy);

  items.forEach((item, i) => {
    const { x, y, width, height } = item.home;
    ctx.save();
    ctx.translate(x + width / 2, y + height / 2);
    ctx.rotate(((item.rotation ?? 0) * Math.PI) / 180);
    ctx.translate(-width / 2, -height / 2);
    drawItem(ctx, picture, item, bitmaps[i]);
    ctx.restore();
  });
  bitmaps.forEach((bitmap) => bitmap?.close());

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("No picture"))),
      "image/png",
    ),
  );
}

/**
 * Puts a picture of part of the canvas on the system clipboard. Paste then makes a new image
 * wherever the pointer is. Call it straight from a click, or the clipboard refuses.
 */
export async function copyAsImage(picture: Picture) {
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ "image/png": render(picture) }),
    ]);
    useClipboardStore.getState().clear();
    pushEvent("Copied as an image. Paste to place it.");
  } catch (error) {
    pushEvent(`Could not copy as an image: ${String(error)}`);
  }
}
