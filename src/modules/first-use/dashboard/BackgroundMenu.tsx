import { useEffect, useRef, useState } from "react";
import { Palette } from "lucide-react";
import ColorCircle from "@/components/ColorCircle";
import { Button } from "@/components/ui/button";
import { ROOT_ID } from "@/domain/library/library";
import { useDashboardBgStore } from "@/modules/first-use/dashboard/dashboardBg";
import { useLibraryStore } from "@/stores/library/library";

const ITEM =
  "hover:bg-accent flex w-full items-center gap-2 rounded px-2 py-1.5 text-left";

/** Pick a color or an image for the dashboard's background. */
export default function BackgroundMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const color = useDashboardBgStore((state) => state.color);
  const fit = useDashboardBgStore((state) => state.fit);
  const hasImage = useLibraryStore((state) => {
    const object = state.library.objects[ROOT_ID];
    return object?.kind === "space" && Boolean(object.cover);
  });

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    }
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Palette className="size-3.5" />
        Background
      </Button>
      {open && (
        <div
          role="menu"
          className="bg-popover text-popover-foreground absolute top-full right-0 z-50 mt-1 w-56 rounded-md border p-1 text-sm shadow-md"
        >
          <label className={`${ITEM} cursor-pointer`}>
            <span className="flex-1">Color</span>
            <ColorCircle
              label="Background color"
              value={color ?? "#1a1a1a"}
              onChange={(next) => useDashboardBgStore.getState().setColor(next)}
            />
          </label>
          <button
            type="button"
            role="menuitem"
            className={ITEM}
            onClick={() => void useLibraryStore.getState().chooseCover(ROOT_ID)}
          >
            Choose image…
          </button>
          {hasImage && (
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={fit === "cover"}
              className={ITEM}
              onClick={() =>
                useDashboardBgStore
                  .getState()
                  .setFit(fit === "cover" ? "contain" : "cover")
              }
            >
              {fit === "cover" ? "Show whole image" : "Fill and crop"}
            </button>
          )}
          {hasImage && (
            <button
              type="button"
              role="menuitem"
              className={ITEM}
              onClick={() =>
                void useLibraryStore.getState().clearCover(ROOT_ID)
              }
            >
              Remove image
            </button>
          )}
          {(color !== null || hasImage) && (
            <>
              <div className="bg-border my-1 h-px" />
              <button
                type="button"
                role="menuitem"
                className={ITEM}
                onClick={() => {
                  useDashboardBgStore.getState().setColor(null);
                  if (hasImage) {
                    void useLibraryStore.getState().clearCover(ROOT_ID);
                  }
                }}
              >
                Reset to default
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
