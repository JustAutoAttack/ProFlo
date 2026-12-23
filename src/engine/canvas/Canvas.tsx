import { Profiler, useEffect, useMemo } from "react";
import { deriveSpaceStore } from "@/domain/canvas/deriveSpaceStore";
import { useAssetStore } from "@/stores/library/assets";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { useLibraryStore } from "@/stores/library/library";
import { useSessionStore } from "@/stores/canvas/session";
import { useCanvasStore } from "@/stores/canvas/canvas";
import Viewport from "@/engine/viewport/Viewport";
import type { ViewportSlots } from "@/engine/viewport/slots";

// The library is loaded once, however many canvases there are
let booting: Promise<void> | null = null;

// Temporary timing log, to go with the one in libraryRunner. Outside the component,
// because reading the clock during render is not allowed there.
function timedDerive(...args: Parameters<typeof deriveSpaceStore>) {
  const start = performance.now();
  const derived = deriveSpaceStore(...args);
  console.log(`[perf] rebuild ${Math.round(performance.now() - start)}ms`);
  return derived;
}

export default function Canvas({
  canvasId = "canvas",
  slots,
}: {
  canvasId?: string;
  slots?: ViewportSlots;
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
    useCanvasStore.getState().register(canvasId);
    return () => useCanvasStore.getState().unregister(canvasId);
  }, [canvasId]);

  // The canvas shows one project: its root space is the project itself
  const store = useMemo(() => {
    if (!ready || project === null || !library.objects[project]) return null;
    return timedDerive(library, assets, project);
  }, [ready, assets, library, project]);

  // The saved session must be read before the canvas starts, so it can open where you left off
  if (!store || !sessionLoaded) {
    return (
      <div className="bg-muted text-muted-foreground flex h-full w-full items-center justify-center text-sm">
        {error ?? (project === null ? "" : "Loading library…")}
      </div>
    );
  }
  return (
    // Temporary: time React spends on this canvas, to compare with "settled"
    <Profiler
      id={canvasId}
      onRender={(id, phase, actualDuration) => {
        if (actualDuration > 10) {
          console.log(
            `[perf] react ${id} ${phase} ${Math.round(actualDuration)}ms`,
          );
        }
      }}
    >
      <Viewport key={project} store={store} canvasId={canvasId} slots={slots} />
    </Profiler>
  );
}
