import type { Camera } from "./camera";
import { coverRect, rebaseIn, type Affine, type Size } from "./rebase";
import type { Rect, Space } from "@/domain/canvas/space";

/** Share of a frame kept clear around its thumbnail, and the band reserved for the title. */
const THUMB_PADDING = 0.05;
const TITLE_BAND = 0.1;
/** Margin kept around the real contents when a space is first entered. */
const HOME_MARGIN = 0.06;
/** A frame starts unfolding once its shorter side covers this share of the viewport. */
const UNFOLD_START = 0.25;

export function fitAffine(content: Rect, target: Rect): Affine {
  const scale = Math.min(
    target.width / content.width,
    target.height / content.height,
  );
  return {
    scale,
    x:
      target.x + (target.width - content.width * scale) / 2 - content.x * scale,
    y:
      target.y +
      (target.height - content.height * scale) / 2 -
      content.y * scale,
  };
}

export function applyAffine(map: Affine, rect: Rect): Rect {
  return {
    x: rect.x * map.scale + map.x,
    y: rect.y * map.scale + map.y,
    width: rect.width * map.scale,
    height: rect.height * map.scale,
  };
}

export function lerpRect(a: Rect, b: Rect, t: number): Rect {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    width: a.width + (b.width - a.width) * t,
    height: a.height + (b.height - a.height) * t,
  };
}

/** Thumbnail coordinates to the parent's coordinates, for a frame at `frame`. */
export function thumbAffine(space: Space, frame: Rect): Affine {
  const pad = Math.min(frame.width, frame.height) * THUMB_PADDING;
  const band = frame.height * TITLE_BAND;
  return fitAffine(
    {
      x: 0,
      y: 0,
      width: space.thumbSize.width,
      height: space.thumbSize.height,
    },
    {
      x: frame.x + pad,
      y: frame.y + pad + band,
      width: frame.width - 2 * pad,
      height: frame.height - 2 * pad - band,
    },
  );
}

/** The part of `frame` you see once it fills the viewport (the frame cropped to the screen's shape). */
export function visibleRect(frame: Rect, viewport: Size): Rect {
  const zoom = Math.max(
    viewport.width / frame.width,
    viewport.height / frame.height,
  );
  const width = viewport.width / zoom;
  const height = viewport.height / zoom;
  return {
    x: frame.x + (frame.width - width) / 2,
    y: frame.y + (frame.height - height) / 2,
    width,
    height,
  };
}

/**
 * The space's real coordinates to the parent's coordinates at the moment you step inside:
 * all the contents fit what is visible once the frame fills the screen.
 */
export function realAffine(space: Space, frame: Rect, viewport: Size): Affine {
  const visible = visibleRect(frame, viewport);
  const mx = visible.width * HOME_MARGIN;
  const my = visible.height * HOME_MARGIN;
  return fitAffine(space.bounds, {
    x: visible.x + mx,
    y: visible.y + my,
    width: visible.width - 2 * mx,
    height: visible.height - 2 * my,
  });
}

/** The camera, in the space's own coordinates, that you land on when entering it. */
export function homeCamera(space: Space, frame: Rect, viewport: Size): Camera {
  return rebaseIn(
    coverRect(frame, viewport),
    realAffine(space, frame, viewport),
  );
}

/** 0 while a frame is a thumbnail, 1 once it fills the screen. Depends only on how big it looks. */
export function unfoldAmount(
  screenWidth: number,
  screenHeight: number,
  viewport: Size,
): number {
  const coverage = Math.min(
    screenWidth / viewport.width,
    screenHeight / viewport.height,
  );
  const t = Math.min(
    1,
    Math.max(0, (coverage - UNFOLD_START) / (1 - UNFOLD_START)),
  );
  return t * t * (3 - 2 * t);
}
