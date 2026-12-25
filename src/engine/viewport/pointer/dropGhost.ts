/**
 * Shows what a move would drop while the pointer is over another canvas. The dragged
 * items are drawn inside their own canvas, which clips them, so copies of them are drawn
 * above the page. They use the same placement as `dropOnCanvas`: same size on screen,
 * same layout, turned the way the target view is turned.
 */
import { screenToWorld } from "@/engine/camera/camera";
import {
  centerOf,
  rotateAbout,
  turnCss,
  uprightAngle,
} from "@/engine/camera/turn";
import { draggedObjectElement } from "@/engine/scene/objects/draggedElements";
import { getCanvasHandle } from "@/stores/canvas/canvasHandles";
import { useLibraryStore } from "@/stores/library/library";
import { turnOf } from "@/stores/canvas/viewTurn";
import type { ViewportController } from "@/engine/viewport/controller";
import type { DragState } from "@/engine/viewport/interactionTypes";

type Ghost = {
  canvas: string;
  /** Changes when the items would be drawn differently, so they are copied again. */
  key: string;
  root: HTMLDivElement;
  frame: HTMLDivElement;
  items: HTMLDivElement;
  label: HTMLDivElement;
};

let ghost: Ghost | null = null;

export function hideDropGhost() {
  ghost?.root.remove();
  ghost = null;
}

function box(parent: HTMLElement, css: string) {
  const element = document.createElement("div");
  element.style.cssText = `position:absolute;${css}`;
  parent.appendChild(element);
  return element;
}

function build(canvas: string, key: string): Ghost {
  const root = document.createElement("div");
  root.setAttribute("aria-hidden", "true");
  root.style.cssText =
    "position:fixed;inset:0;z-index:9999;pointer-events:none;overflow:hidden";
  const frame = box(
    root,
    "box-sizing:border-box;border:2px dashed var(--primary);border-radius:9px",
  );
  const items = box(root, "width:0;height:0;opacity:0.7");
  const label = box(
    root,
    "padding:2px 8px;border-radius:6px;font-size:12px;white-space:nowrap;background:var(--primary);color:var(--primary-foreground)",
  );
  document.body.appendChild(root);
  return { canvas, key, root, frame, items, label };
}

/** True while the pointer is over another canvas. */
export function updateDropGhost(
  c: ViewportController,
  drag: DragState,
): boolean {
  const client = drag.client;
  // A link or copy drag cannot cross canvases, so it gets no ghost
  const under =
    drag.mode === "move" && !c.linkRef.current && client
      ? document
          .elementFromPoint(client.x, client.y)
          ?.closest<HTMLElement>("[data-canvas-id]")
      : null;
  const id = under?.dataset.canvasId;
  const target =
    client && id && id !== c.canvasId
      ? getCanvasHandle(id)?.dropTarget(client)
      : null;
  if (!client || !under || !id || !target) {
    hideDropGhost();
    return false;
  }

  const { library } = useLibraryStore.getState();
  // As in the drop: a space cannot go inside itself
  const moving = drag.carried.filter((item) => {
    const placement = library.placements[Number(item.id)];
    return placement && !target.path.includes(String(placement.object));
  });

  const { camera } = c.navRef.current;
  const from = screenToWorld(camera, drag.screen);
  const spin = target.upright - uprightAngle(turnOf(c.canvasId));
  const source = document.querySelector(`[data-canvas-id="${c.canvasId}"]`);
  const key = [camera.zoom, spin, ...moving.map((item) => item.id)].join();

  if (ghost?.canvas !== id || ghost.key !== key) {
    hideDropGhost();
    ghost = build(id, key);
    for (const item of moving) {
      const rect = drag.rects[item.id];
      const holder = box(ghost.items, "");
      holder.dataset.item = item.id;
      holder.style.width = `${rect.width * camera.zoom}px`;
      holder.style.height = `${rect.height * camera.zoom}px`;
      holder.style.transform = `rotate(${spin}deg)`;

      const drawn = source && draggedObjectElement(item.id, source);
      if (drawn) {
        const scaled = box(
          holder,
          `left:0;top:0;width:${rect.width}px;height:${rect.height}px;transform-origin:0 0;transform:scale(${camera.zoom})`,
        );
        const copy = drawn.cloneNode(true) as HTMLElement;
        copy.style.transform = "none";
        scaled.appendChild(copy);
      } else {
        // Not drawn, so show where it will be
        holder.style.border = "1px dashed var(--primary)";
      }
    }
  }

  const bounds = under.getBoundingClientRect();
  ghost.frame.style.left = `${bounds.left}px`;
  ghost.frame.style.top = `${bounds.top}px`;
  ghost.frame.style.width = `${bounds.width}px`;
  ghost.frame.style.height = `${bounds.height}px`;

  ghost.items.style.left = `${client.x}px`;
  ghost.items.style.top = `${client.y}px`;
  ghost.items.style.transformOrigin = "0 0";
  ghost.items.style.transform = turnCss(turnOf(id)) ?? "none";
  for (const holder of ghost.items.children as HTMLCollectionOf<HTMLElement>) {
    const rect = drag.rects[holder.dataset.item ?? ""];
    if (!rect) continue;
    const center = centerOf(rect);
    const offset = rotateAbout(
      {
        x: (center.x - from.x) * camera.zoom,
        y: (center.y - from.y) * camera.zoom,
      },
      spin,
      { x: 0, y: 0 },
    );
    holder.style.left = `${offset.x - (rect.width * camera.zoom) / 2}px`;
    holder.style.top = `${offset.y - (rect.height * camera.zoom) / 2}px`;
  }

  ghost.label.textContent =
    moving.length === 0
      ? "Can’t drop a space inside itself"
      : `Move ${moving.length} item${moving.length === 1 ? "" : "s"} here`;
  ghost.label.style.left = `${client.x + 14}px`;
  ghost.label.style.top = `${client.y + 14}px`;
  return true;
}
