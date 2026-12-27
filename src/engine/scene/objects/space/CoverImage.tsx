import { isDocumentName } from "@/domain/content/documents";
import { DocumentPreview } from "@/engine/scene/objects/image/DocumentPreview";
import type { ImageAsset } from "@/domain/canvas/space";
import { useImageVariants } from "@/engine/scene/objects/image/imageLibrary";
import { pickVariant } from "@/engine/scene/objects/image/imageVariants";

type Props = {
  asset: ImageAsset;
  screenWidth: number;
  opacity: number;
  radius: number;
  /** "cover" fills the frame and crops. "contain" shows the whole picture. */
  fit?: "cover" | "contain";
};

/** A space's chosen thumbnail, cropped to fill its frame. */
export function CoverImage(props: Props) {
  if (!isDocumentName(props.asset.url)) return <PictureCover {...props} />;
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ opacity: props.opacity, borderRadius: props.radius }}
    >
      <DocumentPreview asset={props.asset} fill={props.fit !== "contain"} />
    </div>
  );
}

function PictureCover({
  asset,
  screenWidth,
  opacity,
  radius,
  fit = "cover",
}: Props) {
  const variants = useImageVariants(asset);
  if (!variants) return null;
  const { url } = pickVariant(
    variants,
    screenWidth,
    window.devicePixelRatio || 1,
  );
  return (
    <img
      src={url}
      alt=""
      draggable={false}
      className={`absolute inset-0 h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"}`}
      style={{ opacity, borderRadius: radius }}
    />
  );
}
