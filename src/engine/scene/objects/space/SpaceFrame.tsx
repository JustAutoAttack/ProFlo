import { useContext, type CSSProperties } from "react";
import { Image as ImageIcon } from "lucide-react";
import type { ChildSpaceItem, Rect } from "@/domain/canvas/space";
import {
  applyAffine,
  lerpRect,
  realAffine,
  thumbAffine,
  unfoldAmount,
} from "@/engine/camera/unfold";
import { useLookStore } from "@/stores/settings/look";
import { useSettingsStore } from "@/stores/settings/settings";
import { CoverImage } from "./CoverImage";
import { ImageNamesContext } from "@/engine/scene/objects/image/imageNamesContext";
import { Mosaic } from "./Mosaic";
import { SpacePreview } from "./SpacePreview";
import {
  isOffScreen,
  toScreen,
  type RenderContext,
} from "@/engine/scene/renderContext";
import { SpaceItems } from "@/engine/scene/objects/SpaceItems";
import {
  GRID_CELL,
  gridScale,
  minGridPx,
  canvasColor,
  frameBorderColor,
  gridColor,
  titleColor,
} from "@/engine/scene/spaceStyle";
import { FrameGrid, gridSteps } from "@/engine/scene/background/GridLines";

/** Frames smaller than this on screen are drawn as flat boxes. */
const MIN_DETAIL_PX = 40;
/** Safety cap on how many frames deep thumbnails are drawn. */
const MAX_LEVELS = 4;
/** How much faster than the unfold a picture gives way to the contents. */
const REVEAL_SPEED = 4;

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

  const mosaic = (space.mosaic ?? [])
    .map((id) => store.assets[id])
    .filter(Boolean);
  const cover =
    mosaic.length === 0 && space.cover ? store.assets[space.cover] : undefined;
  // "Use images" with nothing to show
  const blank = space.mosaic !== undefined && mosaic.length === 0 && !cover;
  const pictured = Boolean(cover) || mosaic.length > 0 || blank;
  // The contents take over from the picture early, so the two are not left half faded
  const reveal = Math.min(1, u * REVEAL_SPEED);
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
  const steps =
    gridOn && real !== null && u > 0.01
      ? gridSteps(
          GRID_CELL * gridScale(gridLevel) * real.scale * view.zoom,
          minGridPx(gridLevel),
        )
      : null;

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
        {cover && reveal < 1 && (
          <CoverImage
            asset={cover}
            screenWidth={s.width}
            opacity={1 - reveal}
            radius={radius}
          />
        )}
        {mosaic.length > 0 && reveal < 1 && (
          <Mosaic
            assets={mosaic}
            width={rect.width}
            height={rect.height}
            screenWidth={s.width}
            opacity={1 - reveal}
          />
        )}
        {blank && reveal < 1 && (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ color: titleColor(space), opacity: 0.45 * (1 - reveal) }}
          >
            <ImageIcon
              size={Math.min(rect.width, rect.height) * 0.3}
              strokeWidth={1.5}
            />
          </div>
        )}
        {steps && real && (
          <FrameGrid
            steps={steps}
            rect={rect}
            rotation={item.rotation ?? 0}
            origin={{ x: real.x - rect.x, y: real.y - rect.y }}
            view={view}
            viewport={viewport}
            color={gridColor(space)}
            opacity={u}
            radius={radius}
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
            className="absolute origin-top-left whitespace-nowrap"
            style={{
              left: rect.width * 0.05,
              top: rect.height * 0.025,
              // Laid out at screen size and scaled back, so it stays sharp
              fontSize: titleSize * view.zoom,
              transform: `scale(${1 / view.zoom})`,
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
      {/* From a distance the contents are one drawn picture, not live objects */}
      {detailed && !pictured && u === 0 && (
        <SpacePreview
          space={space}
          store={store}
          rect={rect}
          screenWidth={s.width}
        />
      )}
      {detailed && u > 0 && (
        // Clipped to the frame. The inner div undoes the offset, so the children
        // stay in the same coordinates as the frame itself.
        <div
          className="absolute overflow-visible"
          style={{ ...paper, backgroundColor: undefined }}
        >
          <div
            className="absolute"
            style={{
              left: -rect.x,
              top: -rect.y,
              opacity: pictured ? reveal : 1,
            }}
          >
            <SpaceItems
              space={space}
              rects={childRects}
              ctx={ctx}
              level={level + 1}
            />
          </div>
        </div>
      )}
    </div>
  );
}
