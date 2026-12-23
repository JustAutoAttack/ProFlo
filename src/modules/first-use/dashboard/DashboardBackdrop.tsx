import { useEffect, useRef, useState } from "react";
import { CoverImage } from "@/engine/scene/objects/space/CoverImage";
import { ROOT_ID } from "@/domain/library/library";
import { useAssetStore } from "@/stores/library/assets";
import { useDashboardBgStore } from "@/modules/first-use/dashboard/dashboardBg";
import { useLibraryStore } from "@/stores/library/library";

/** The dashboard's background: the chosen color, with the chosen image over it. */
export function DashboardBackdrop() {
  const rootObject = useLibraryStore((state) => state.library.objects[ROOT_ID]);
  const assets = useAssetStore((state) => state.assets);
  const color = useDashboardBgStore((state) => state.color);
  const fit = useDashboardBgStore((state) => state.fit);
  // The background's real width, so a bigger window gets a sharper copy of the image
  const backdrop = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1600);

  const image =
    rootObject?.kind === "space" && rootObject.cover
      ? assets[rootObject.cover]
      : undefined;

  useEffect(() => {
    const node = backdrop.current;
    if (!node) return;
    const update = () => setWidth(Math.round(node.clientWidth));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    void useDashboardBgStore.getState().load();
  }, []);

  return (
    <div
      ref={backdrop}
      className="absolute inset-0 overflow-hidden bg-[var(--dock-backdrop)]"
      style={color ? { backgroundColor: color } : undefined}
    >
      {image && (
        <CoverImage
          asset={image}
          screenWidth={width}
          opacity={1}
          radius={0}
          fit={fit}
        />
      )}
    </div>
  );
}
