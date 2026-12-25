import { useEffect, useRef, useState } from "react";
import { RefreshCw, Snowflake, TriangleAlert } from "lucide-react";
import type { ImageAsset } from "@/domain/canvas/space";
import { CONTENT_DRAG } from "@/engine/viewport/import/contentDrag";
import { CoverImage } from "@/engine/scene/objects/space/CoverImage";

/** True once the element has come near the screen, so off-screen previews are not made. */
function useSeen() {
  const ref = useRef<HTMLButtonElement>(null);
  const [seen, setSeen] = useState(
    () => typeof IntersectionObserver === "undefined",
  );
  useEffect(() => {
    const node = ref.current;
    if (seen || !node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [seen]);
  return { ref, seen };
}

/** One imported item: preview, name and a mark for what kind it is. Drag it onto a canvas. */
export default function ContentTile({
  asset,
  selected,
  onSelect,
}: {
  asset: ImageAsset;
  selected: boolean;
  onSelect: () => void;
}) {
  const { ref, seen } = useSeen();
  const kind = asset.missing ? "Missing" : asset.live ? "Live" : "Copy";
  const Icon = asset.missing
    ? TriangleAlert
    : asset.live
      ? RefreshCw
      : Snowflake;

  return (
    <button
      ref={ref}
      type="button"
      title={`${asset.name} · ${kind}`}
      aria-pressed={selected}
      draggable={!asset.missing}
      onDragStart={(event) => {
        event.dataTransfer.setData(CONTENT_DRAG, asset.id);
        event.dataTransfer.effectAllowed = "copy";
      }}
      onClick={onSelect}
      className={`flex min-w-0 flex-col gap-1 rounded-md border-2 p-1 text-left ${
        selected ? "border-primary bg-accent" : "border-transparent"
      }`}
    >
      <span className="bg-muted relative block aspect-square w-full overflow-hidden rounded">
        {seen && (
          <CoverImage
            asset={asset}
            screenWidth={128}
            opacity={asset.missing ? 0.4 : 1}
            radius={0}
            fit="contain"
          />
        )}
        <span
          className={`bg-popover/90 absolute right-1 bottom-1 flex size-5 items-center justify-center rounded ${
            asset.missing ? "text-destructive" : ""
          }`}
        >
          <Icon aria-hidden className="size-3" />
          <span className="sr-only">{kind}</span>
        </span>
      </span>
      <span className="truncate text-xs">{asset.name}</span>
    </button>
  );
}
