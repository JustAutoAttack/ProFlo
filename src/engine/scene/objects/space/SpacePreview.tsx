import { memo, useEffect, useRef } from "react";
import { parseDrawing, strokePath } from "@/domain/canvas/annotations";
import { parseShape, shapePath, shapeStroke } from "@/domain/canvas/shapes";
import type {
  ImageAsset,
  Rect,
  Space,
  SpaceItem,
  SpaceStore,
} from "@/domain/canvas/space";
import { isDocumentName } from "@/domain/content/documents";
import { applyAffine, thumbAffine } from "@/engine/camera/unfold";
import { useDefaultColors } from "@/engine/scene/defaultColors";
import { canvasColor, frameBorderColor } from "@/engine/scene/spaceStyle";
import { imageVariant } from "@/ipc/assets";
import { useFiltered } from "@/stores/library/filter";
import { useLibraryStore } from "@/stores/library/library";
import { useLookStore } from "@/stores/settings/look";

const MAX_SIDE = 1024;
const SMALL = 256;
const MAX_LOADING = 4;

// Small pictures, shared by every preview. Loaded a few at a time.
const pictures = new Map<string, Promise<HTMLImageElement | null>>();
const waiting: (() => void)[] = [];
let loading = 0;

function next() {
  while (loading < MAX_LOADING && waiting.length > 0) waiting.shift()!();
}

function picture(asset: ImageAsset): Promise<HTMLImageElement | null> {
  let found = pictures.get(asset.url);
  if (!found) {
    found = new Promise((resolve) => {
      waiting.push(() => {
        loading++;
        const done = (image: HTMLImageElement | null) => {
          loading--;
          // A failure is tried again next time
          if (!image) pictures.delete(asset.url);
          resolve(image);
          next();
        };
        const url =
          asset.width > SMALL
            ? imageVariant(asset.id, SMALL)
            : Promise.resolve(asset.url);
        url.then(
          (src) => {
            const image = new Image();
            image.onload = () => done(image);
            image.onerror = () => done(null);
            image.src = src;
          },
          () => done(null),
        );
      });
      next();
    });
    pictures.set(asset.url, found);
  }
  return found;
}

type Colors = ReturnType<typeof useDefaultColors>;

function drawItem(
  ctx: CanvasRenderingContext2D,
  store: SpaceStore,
  item: SpaceItem,
  image: HTMLImageElement | null,
  colors: Colors,
) {
  const { width, height } = item.home;
  const { objects } = useLibraryStore.getState().library;
  const object = "objectId" in item ? objects[item.objectId] : undefined;
  const raw = object && "data" in object ? object.data : null;

  if (item.kind === "image" || item.kind === "document") {
    if (!image) {
      ctx.fillStyle = "rgba(128,128,128,0.25)";
      ctx.fillRect(0, 0, width, height);
      return;
    }
    const crop = item.crop ?? { x: 0, y: 0, width: 1, height: 1 };
    ctx.drawImage(
      image,
      crop.x * image.naturalWidth,
      crop.y * image.naturalHeight,
      crop.width * image.naturalWidth,
      crop.height * image.naturalHeight,
      0,
      0,
      width,
      height,
    );
    return;
  }

  if (item.kind === "text") {
    // Too small to read from here: a line for each line of words is enough
    const lines = item.text.text.split("\n").slice(0, 12);
    const step = height / Math.max(lines.length, 3);
    ctx.fillStyle = colors.text(item.text.color);
    ctx.globalAlpha *= 0.6;
    lines.forEach((line, i) => {
      const share = Math.min(1, line.length / 30);
      ctx.fillRect(0, step * (i + 0.3), width * share, step * 0.4);
    });
    return;
  }

  if (item.kind === "shape") {
    const data = raw ? parseShape(raw) : item.shape;
    const path = new Path2D(shapePath(data, width, height));
    if (data.fill) {
      ctx.fillStyle = data.fill;
      ctx.fill(path);
    }
    if (data.color) {
      ctx.strokeStyle = colors.stroke(data.color);
      ctx.lineWidth = shapeStroke(data);
      ctx.stroke(path);
    }
    return;
  }

  if (item.kind === "drawing") {
    const data = raw ? parseDrawing(raw) : item.drawing;
    ctx.scale(width / data.width, height / data.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const stroke of data.strokes) {
      ctx.strokeStyle = colors.stroke(stroke.color);
      ctx.lineWidth = stroke.size;
      ctx.stroke(new Path2D(strokePath(stroke.points)));
    }
    return;
  }

  if (item.kind !== "space") return;
  const inner = store.spaces[item.spaceId];
  if (!inner) return;
  ctx.fillStyle = canvasColor(inner);
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = frameBorderColor(inner);
  ctx.lineWidth = Math.max(width, height) * 0.01;
  ctx.strokeRect(0, 0, width, height);
}

type Props = {
  space: Space;
  store: SpaceStore;
  rect: Rect;
  screenWidth: number;
};

/** A space's contents drawn once onto a single canvas. */
export const SpacePreview = memo(function SpacePreview({
  space,
  store,
  rect,
  screenWidth,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const colors = useDefaultColors();
  const look = useLookStore((state) => state.version);
  const flagged = useFiltered();

  // Sizes go in powers of two, so most zoom steps reuse the drawing
  const wanted = screenWidth * (window.devicePixelRatio || 1);
  const pixels = Math.min(MAX_SIDE, 2 ** Math.ceil(Math.log2(wanted)));
  const { width, height } = rect;

  useEffect(() => {
    let stale = false;
    const frame = { x: 0, y: 0, width, height };
    const map = thumbAffine(space, frame);
    const images = space.items.map((item) => {
      if (item.kind !== "image" && item.kind !== "document") return null;
      const asset = store.assets[item.assetId];
      if (!asset || isDocumentName(asset.url)) return null;
      return picture(asset);
    });

    void Promise.all(images).then((loaded) => {
      const canvas = ref.current;
      if (stale || !canvas) return;
      const scale = pixels / width;
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(scale, scale);
      space.items.forEach((item, i) => {
        const at = applyAffine(map, item.thumb);
        ctx.save();
        if (flagged?.has(item.id)) ctx.globalAlpha = 0.15;
        ctx.translate(at.x + at.width / 2, at.y + at.height / 2);
        ctx.rotate(((item.rotation ?? 0) * Math.PI) / 180);
        ctx.scale(at.width / item.home.width, at.height / item.home.height);
        ctx.translate(-item.home.width / 2, -item.home.height / 2);
        drawItem(ctx, store, item, loaded[i], colors);
        ctx.restore();
      });
    });

    return () => {
      stale = true;
    };
    // `colors` is a new object each render; `look` says when it really changed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [space, store, width, height, pixels, look, flagged]);

  return (
    <canvas
      ref={ref}
      className="pointer-events-none absolute"
      style={{ left: rect.x, top: rect.y, width, height }}
    />
  );
});
