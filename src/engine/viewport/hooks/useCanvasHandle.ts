import { useEffect, useRef } from "react";
import { localPoint } from "@/engine/viewport/localPoint";
import { screenToWorld } from "@/engine/camera/camera";
import { validPath } from "@/engine/camera/nav";
import { uprightAngle } from "@/engine/camera/turn";
import { turnOf } from "@/stores/canvas/viewTurn";
import { useAreaStore } from "@/stores/canvas/area";
import {
  createShapeInArea,
  isShapeType,
} from "@/engine/viewport/tools/shapeTool";
import {
  registerCanvasHandle,
  type CanvasHandle,
} from "@/stores/canvas/canvasHandles";
import type { ViewportController } from "@/engine/viewport/controller";

/** Lets quick slots create objects and set the zoom on this canvas. */
export function useCanvasHandle(c: ViewportController) {
  const { ref, navRef, canvasId, zoom, actions } = c;
  const handleRef = useRef<CanvasHandle | null>(null);

  useEffect(() => {
    handleRef.current = {
      createAt: (kind, client) => {
        const box = ref.current?.getBoundingClientRect();
        if (!box) return;
        const screen = client
          ? localPoint(canvasId, box, { clientX: client.x, clientY: client.y })
          : { x: box.width / 2, y: box.height / 2 };
        const world = screenToWorld(navRef.current.camera, screen);
        if (kind === "text") void actions.createText(world);
        else void actions.createSpaceAt(world);
      },
      setZoomPercent: zoom.setZoomPercent,
      fillArea: (tool) => {
        if (tool !== "text" && !isShapeType(tool)) return false;
        const { area, clear } = useAreaStore.getState();
        const { camera, path } = navRef.current;
        const space = validPath(c.store, path).slice(-1)[0];
        if (area?.canvasId !== canvasId || area.space !== space) return false;
        const { rect, degrees } = area;
        if (Math.max(rect.width, rect.height) * camera.zoom < 4) return false;
        clear();
        if (isShapeType(tool)) {
          createShapeInArea(canvasId, space, tool, rect, degrees, camera.zoom);
        } else {
          void actions.createText(
            { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
            rect,
          );
        }
        return true;
      },
      dropTarget: (client) => {
        const box = ref.current?.getBoundingClientRect();
        if (!box) return null;
        const { camera, path } = navRef.current;
        const valid = validPath(c.store, path);
        const screen = localPoint(canvasId, box, {
          clientX: client.x,
          clientY: client.y,
        });
        return {
          space: valid[valid.length - 1],
          path: valid,
          at: screenToWorld(camera, screen),
          zoom: camera.zoom,
          upright: uprightAngle(turnOf(canvasId)),
        };
      },
    };
  });

  useEffect(
    () =>
      registerCanvasHandle(canvasId, {
        createAt: (kind, client) => handleRef.current?.createAt(kind, client),
        setZoomPercent: (percent) => handleRef.current?.setZoomPercent(percent),
        dropTarget: (client) => handleRef.current?.dropTarget(client) ?? null,
        fillArea: (tool) => handleRef.current?.fillArea(tool) ?? false,
      }),
    [canvasId],
  );
}
