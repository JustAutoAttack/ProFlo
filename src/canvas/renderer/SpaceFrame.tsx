import { useContext, type CSSProperties } from "react";
import type { ChildSpaceItem, Rect } from "../../model/space";
import {
  applyAffine,
  lerpRect,
  realAffine,
  thumbAffine,
  unfoldAmount,
} from "../camera/unfold";
import { useLookStore } from "../../stores/look";
import { useSettingsStore } from "../../stores/settings";
import { CoverImage } from "./CoverImage";
import { ImageNamesContext } from "./imageNamesContext";
import { Mosaic } from "./Mosaic";
import { isOffScreen, toScreen, type RenderContext } from "./renderContext";
import { SpaceItems } from "./SpaceItems";
import {
  GRID_CELL,
  gridScale,
  MIN_GRID_PX,
  canvasColor,
  frameBorderColor,
  gridColor,
  gridImage,
  titleColor,
} from "./spaceStyle";

/** Frames smaller than this on screen are drawn as flat boxes. */
const MIN_DETAIL_PX = 40;
/** Safety cap on how many frames deep thumbnails are drawn. */
const MAX_LEVELS = 4;

type FrameProps = {
  item: ChildSpaceItem;
  rect: Rect;
  ctx: RenderContext;
  level: number;
};

/**
 * A child space seen from outside: its thumbnail, which unfolds into the real layout as the
 * frame grows toward filling the screen.
 */
export function SpaceFrame({ item, rect, ctx, level }: FrameProps) {
  const { store, view, viewport } = ctx;
  const showNames = useContext(ImageNamesContext);
  // Redraw when a default color or Plain colors changes
  useLookStore((state) => state.version);
  const gridOn = useSettingsStore((state) => state.settings.showGrid);
  const gridLevel = useSettingsStore((state) => state.settings.gridLevel);
  const space = store.spaces[item.spaceId];
  const s = toScreen(rect, view);
  if (s.width < 2 || isOffScreen(s, viewport)) return null;

  const u = unfoldAmount(s.width, s.height, viewport);
  const detailed = s.width >= MIN_DETAIL_PX && level < MAX_LEVELS;
  const real = u > 0 ? realAffine(space, rect, viewport) : null;

  const mosaic = ((space as { mosaic?: string[] }).mosaic ?? [])
    .map((id) => store.assets[id])
    .filter(Boolean);
  const cover =
    mosaic.length === 0 && space.cover ? store.assets[space.cover] : undefined;
  const pictured = Boolean(cover) || mosaic.length > 0;
  const radius = Math.min(rect.width, rect.height) * 0.02;
  const paper: CSSProperties = {
    left: rect.x,
    top: rect.y,
    width: rect.width,
    height: rect.height,
    backgroundColor: canvasColor(space),
    borderRadius: radius,
  };

  const titleSize = rect.height * 0.07;
  const showTitle =
    showNames && detailed && titleSize * view.zoom >= 7 && u < 0.99;
  const gridCell = real ? GRID_CELL * gridScale(gridLevel) * real.scale : 0;
  const showGrid =
    gridOn && real !== null && u > 0.01 && gridCell * view.zoom >= MIN_GRID_PX;

  let childRects: Rect[] = [];
  if (detailed) {
    const thumb = thumbAffine(space, rect);
    childRects = space.items.map((it) => {
      const t = applyAffine(thumb, it.thumb);
      return real ? lerpRect(t, applyAffine(real, it.home), u) : t;
    });
  }

  return (
    <div
      className="pointer-events-none absolute top-0 left-0"
      style={
        item.rotation
          ? {
              transform: `rotate(${item.rotation}deg)`,
              transformOrigin: `${rect.x + rect.width / 2}px ${rect.y + rect.height / 2}px`,
            }
          : undefined
      }
    >
      <div className="pointer-events-none absolute" style={paper}>
        {cover && u < 1 && (
          <CoverImage
            asset={cover}
            screenWidth={s.width}
            opacity={1 - u}
            radius={radius}
          />
        )}
        {mosaic.length > 0 && u < 1 && (
          <Mosaic
            assets={mosaic}
            width={rect.width}
            height={rect.height}
            screenWidth={s.width}
            opacity={1 - u}
          />
        )}
        {showGrid && real && (
          <div
            className="absolute inset-0"
            style={{
              opacity: u,
              borderRadius: radius,
              backgroundImage: gridImage(gridColor(space), 1 / view.zoom),
              backgroundSize: `${gridCell}px ${gridCell}px`,
              backgroundPosition: `${real.x - rect.x}px ${real.y - rect.y}px`,
            }}
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            opacity: 1 - u,
            borderRadius: radius,
            boxShadow: `inset 0 0 0 ${3 / view.zoom}px ${frameBorderColor(space)}`,
          }}
        />
        {showTitle && (
          <div
            className="absolute whitespace-nowrap"
            style={{
              left: rect.width * 0.05,
              top: rect.height * 0.025,
              fontSize: titleSize,
              fontWeight: 600,
              color: titleColor(space),
              backgroundColor: pictured ? canvasColor(space) : undefined,
              opacity: 1 - u,
            }}
          >
            {space.title}
          </div>
        )}
      </div>
      {/* A cover hides the contents until you get close enough for them to unfold */}
      {detailed && (!pictured || u > 0) && (
        <div style={{ opacity: pictured ? u : 1 }}>
          <SpaceItems
            space={space}
            rects={childRects}
            ctx={ctx}
            level={level + 1}
          />
        </div>
      )}
    </div>
  );
}
