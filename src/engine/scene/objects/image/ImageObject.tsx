import { useContext, useEffect, useState } from "react";
import type { Crop, ImageAsset, Rect } from "@/domain/canvas/space";
import type { Camera } from "@/engine/camera/camera";
import { useImageVariants } from "./imageLibrary";
import { ImageNamesContext } from "./imageNamesContext";
import { pickVariant } from "./imageVariants";

/** Sizes on screen, whatever the zoom. */
const NAME_SIZE = 11;
const NAME_LINE = 18;
/** Images narrower than this on screen are too small to label. */
const MIN_NAMED_WIDTH = 40;

type Props = {
  /** Where the image sits, in the coordinates of the view. */
  rect: Rect;
  asset: ImageAsset;
  view: Camera;
  /** On-screen width of the image in CSS pixels. */
  screenWidth: number;
  /** Shown above the image. Left out for images inside a thumbnail. */
  name?: string;
  nameColor: string;
  /** Degrees clockwise around the center of the rect. */
  rotation?: number;
  /** The visible part of the picture. The rect is the size of that part. */
  crop?: Crop | null;
};

export default function ImageObject({
  rect,
  asset,
  view,
  screenWidth,
  name,
  nameColor,
  rotation = 0,
  crop = null,
}: Props) {
  const showNames = useContext(ImageNamesContext);
  const variants = useImageVariants(asset);

  // A cropped picture is drawn larger than its box, so the copy must be sharp for the whole
  const wholeWidth = screenWidth / (crop?.width ?? 1);

  // Show the smallest copy first, then step to the one that fits the screen. The current copy
  // stays up until the next one is decoded, so nothing blinks.
  const [shown, setShown] = useState<string | null>(null);
  const nextUrl = variants
    ? shown === null
      ? variants[0].url
      : pickVariant(variants, wholeWidth, window.devicePixelRatio || 1).url
    : null;

  useEffect(() => {
    if (!nextUrl || nextUrl === shown) return;
    let cancelled = false;
    const img = new Image();
    img.src = nextUrl;
    img
      .decode()
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) setShown(nextUrl);
      });
    return () => {
      cancelled = true;
    };
  }, [nextUrl, shown]);

  const box = {
    left: rect.x,
    top: rect.y,
    width: rect.width,
    height: rect.height,
    transform: rotation ? `rotate(${rotation}deg)` : undefined,
    transformOrigin: "center",
  };
  const picture = crop
    ? {
        left: `${(-crop.x / crop.width) * 100}%`,
        top: `${(-crop.y / crop.height) * 100}%`,
        width: `${100 / crop.width}%`,
        height: `${100 / crop.height}%`,
      }
    : { left: 0, top: 0, width: "100%", height: "100%" };

  return (
    <>
      <div
        className="pointer-events-none absolute overflow-hidden"
        style={{
          ...box,
          background: shown ? undefined : "rgba(128,128,128,0.25)",
        }}
      >
        {shown && (
          <img
            src={shown}
            alt={name ?? asset.name}
            draggable={false}
            decoding="async"
            className="pointer-events-none absolute block max-w-none select-none"
            style={picture}
          />
        )}
      </div>
      {showNames && name && screenWidth >= MIN_NAMED_WIDTH && (
        <div
          className="pointer-events-none absolute truncate"
          style={{
            left: rect.x,
            top: rect.y - NAME_LINE / view.zoom,
            maxWidth: rect.width,
            fontSize: NAME_SIZE / view.zoom,
            lineHeight: `${NAME_LINE / view.zoom}px`,
            color: nameColor,
            opacity: 0.75,
          }}
        >
          {name}
        </div>
      )}
    </>
  );
}
