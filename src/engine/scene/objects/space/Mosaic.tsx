import type { ImageAsset } from "@/domain/canvas/space";
import { squareMosaic } from "@/domain/settings/thumbnailMode";
import { CoverImage } from "./CoverImage";

type Props = {
  assets: ImageAsset[];
  width: number;
  height: number;
  screenWidth: number;
  opacity: number;
};

/** Several pictures in a roughly square block, centered in a frame. */
export function Mosaic({ assets, width, height, screenWidth, opacity }: Props) {
  const block = squareMosaic(assets.map((a) => a.width / a.height));
  const k = 0.94 * Math.min(width / block.width, height / block.height);
  const left = (width - block.width * k) / 2;
  const top = (height - block.height * k) / 2;

  return (
    <div className="absolute inset-0" style={{ opacity }}>
      {assets.map((asset, i) => {
        const rect = block.rects[i];
        return (
          <div
            key={asset.id}
            className="absolute"
            style={{
              left: left + rect.x * k,
              top: top + rect.y * k,
              width: rect.width * k,
              height: rect.height * k,
            }}
          >
            <CoverImage
              asset={asset}
              screenWidth={(screenWidth * rect.width * k) / width}
              opacity={1}
              radius={0}
            />
          </div>
        );
      })}
    </div>
  );
}
