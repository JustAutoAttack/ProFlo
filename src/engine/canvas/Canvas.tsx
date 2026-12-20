import { useEffect, useMemo } from "react";
import { deriveSpaceStore } from "../../model/deriveSpaceStore";
import { useAssetStore } from "../../stores/assets";
import { useDashboardStore } from "../../stores/dashboard";
import { useLibraryStore } from "../../stores/library";
import { useSessionStore } from "../../stores/session";
import { useViewportStore } from "../../stores/viewport";
import SpaceCanvas from "@/engine/space/SpaceCanvas";

// The library is loaded once, however many canvases there are
let booting: Promise<void> | null = null;

export default function Canvas({
  viewportId = "canvas",
}: {
  viewportId?: string;
}) {
  const ready = useLibraryStore((state) => state.ready);
  const library = useLibraryStore((state) => state.library);
  const error = useLibraryStore((state) => state.error);
  const sessionLoaded = useSessionStore((state) => state.loaded);
  const assets = useAssetStore((state) => state.assets);
  const project = useDashboardStore((state) => state.project);

  useEffect(() => {
    void useSessionStore.getState().load();
    // Assets first, so images can be drawn as soon as the library arrives
    booting ??= (async () => {
      await useAssetStore.getState().load();
      await useLibraryStore.getState().load();
    })();
  }, []);

  useEffect(() => {
    useViewportStore.getState().register(viewportId);
    return () => useViewportStore.getState().unregister(viewportId);
  }, [viewportId]);

  // The canvas shows one project: its root space is the project itself
  const store = useMemo(
    () =>
      ready && project !== null && library.objects[project]
        ? deriveSpaceStore(library, assets, project)
        : null,
    [ready, assets, library, project],
  );

  // The saved session must be read before the canvas starts, so it can open where you left off
  if (!store || !sessionLoaded) {
    return (
      <div className="bg-muted text-muted-foreground flex h-full w-full items-center justify-center text-sm">
        {error ?? (project === null ? "" : "Loading library…")}
      </div>
    );
  }
  return <SpaceCanvas key={project} store={store} viewportId={viewportId} />;
}
