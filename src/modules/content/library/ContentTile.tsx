import { useEffect, useRef, useState } from "react";
import { CONTENT_KINDS } from "@/components/contentKind";
import type { ImageAsset } from "@/domain/canvas/space";
import { CONTENT_DRAG } from "@/engine/viewport/import/contentDrag";
import { CoverImage } from "@/engine/scene/objects/space/CoverImage";
import NameInput from "./NameInput";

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

/** One imported item: preview, name and a mark for what kind it is. Drag it to a canvas or folder. */
export default function ContentTile({
  asset,
  selected,
  renaming,
  size,
  onSelect,
  onDragIds,
  onMenu,
  onRename,
}: {
  asset: ImageAsset;
  selected: boolean;
  renaming: boolean;
  size: number;
  onSelect: (keys: { toggle: boolean; range: boolean }) => void;
  /** The ids a drag starting here carries: the whole selection, or just this one. */
  onDragIds: () => string[];
  onMenu: (at: { x: number; y: number }) => void;
  /** Null when the rename was cancelled. */
  onRename: (name: string | null) => void;
}) {
  const { ref, seen } = useSeen();
  const kind =
    CONTENT_KINDS[asset.missing ? "missing" : asset.live ? "live" : "clone"];

  const look = `flex min-w-0 flex-col gap-1 rounded-md border-2 p-1 text-left ${
    selected ? "border-primary bg-accent" : "border-transparent"
  }`;

  return (
    <div className={look}>
      <button
        ref={ref}
        type="button"
        title={`${asset.name} · ${kind.hint}`}
        aria-pressed={selected}
        draggable
        onDragStart={(event) => {
          event.dataTransfer.setData(CONTENT_DRAG, onDragIds().join("\n"));
          event.dataTransfer.effectAllowed = "copyMove";
        }}
        onClick={(event) =>
          onSelect({
            toggle: event.ctrlKey || event.metaKey,
            range: event.shiftKey,
          })
        }
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onMenu({ x: event.clientX, y: event.clientY });
        }}
        className="block w-full"
      >
        <span className="bg-muted relative block aspect-square w-full overflow-hidden rounded">
          {seen && (
            <CoverImage
              asset={asset}
              screenWidth={size}
              opacity={asset.missing ? 0.4 : 1}
              radius={0}
              fit="contain"
            />
          )}
          <span
            className={`absolute bottom-1 left-1 flex items-center gap-1 rounded px-1 py-0.5 text-[10px] leading-none font-medium ${kind.badge}`}
          >
            <kind.Icon aria-hidden className="size-3" />
            <span className={size < 96 ? "sr-only" : ""}>{kind.label}</span>
          </span>
        </span>
      </button>
      {renaming ? (
        <NameInput name={asset.name} onDone={onRename} />
      ) : (
        <span className="truncate text-xs">{asset.name}</span>
      )}
    </div>
  );
}
