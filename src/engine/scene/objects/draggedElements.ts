import { frameBounds } from "@/engine/geometry/items";
import { unionRect, type Rect, type SpaceItem } from "@/domain/canvas/space";

type DraggedElementRole = "object" | "outline";

type RegisteredElement = {
  element: HTMLElement;
  role: DraggedElementRole;
};

type GroupOutlineRegistration = {
  ids: string[];
  pad: number;
};

const elements = new Map<string, Set<RegisteredElement>>();
// Keyed by element, not by group or selection: each open canvas draws its own
const groupOutlines = new Map<HTMLElement, GroupOutlineRegistration>();
const selectionHandles = new Set<HTMLElement>();

export function registerDraggedElement(
  id: string,
  element: HTMLElement | null,
  role: DraggedElementRole = "object",
) {
  let registered = elements.get(id);

  if (element) {
    if (!registered) {
      registered = new Set();
      elements.set(id, registered);
    }

    // React detaches refs before removing a node, so drop dead ones here
    for (const entry of registered) {
      if (entry.element === element) return;
      if (!entry.element.isConnected) registered.delete(entry);
    }

    registered.add({ element, role });
    return;
  }

  if (!registered) return;

  for (const entry of registered) {
    if (!entry.element.isConnected) registered.delete(entry);
  }

  if (registered.size === 0) elements.delete(id);
}

/** The element a canvas draws a dragged item with, if it draws it. */
export function draggedObjectElement(
  id: string,
  canvas: Element,
): HTMLElement | undefined {
  for (const { element, role } of elements.get(id) ?? []) {
    if (role === "object" && canvas.contains(element)) return element;
  }
}

/** Forgets elements that have left the page. */
function prune() {
  for (const element of groupOutlines.keys()) {
    if (!element.isConnected) groupOutlines.delete(element);
  }
  for (const element of selectionHandles) {
    if (!element.isConnected) selectionHandles.delete(element);
  }
}

// React calls a ref with null before the node is removed, and without saying which
// node it was, so removed elements are pruned later instead
export function registerGroupOutline(
  ids: string[],
  element: HTMLElement | null,
  pad: number,
) {
  if (element) groupOutlines.set(element, { ids, pad });
}

export function registerSelectionHandlesElement(element: HTMLElement | null) {
  if (!element) return;
  prune();
  selectionHandles.add(element);
}

function updateGroupOutline(
  element: HTMLElement,
  registration: GroupOutlineRegistration,
  rects: Record<string, Rect>,
) {
  const members: Rect[] = [];

  for (const id of registration.ids) {
    const rect = rects[id];
    if (rect) members.push(rect);
  }

  if (members.length < 2) return;

  const bounds = unionRect(members);
  const pad = registration.pad;
  const width = bounds.width + pad * 2;
  const height = bounds.height + pad * 2;

  element.style.left = `${bounds.x - pad}px`;
  element.style.top = `${bounds.y - pad}px`;
  element.style.width = `${width}px`;
  element.style.height = `${height}px`;

  const svg = element.querySelector("svg");
  const rect = svg?.querySelector("rect");

  if (!svg || !rect) return;

  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));

  rect.setAttribute("x", "0");
  rect.setAttribute("y", "0");
  rect.setAttribute("width", String(width));
  rect.setAttribute("height", String(height));
}

export function rotationsOf(items: SpaceItem[]): Record<string, number> {
  return Object.fromEntries(items.map((item) => [item.id, item.rotation ?? 0]));
}

/**
 * Writes positions straight to the DOM. Styles are set directly, not through CSS
 * variables: a changed variable makes the browser restyle every descendant.
 */
export function applyDraggedRects(
  rects: Record<string, Rect>,
  rotations: Record<string, number> = {},
) {
  const entries = Object.entries(rects);

  if (entries.length === 0) return;

  for (const [id, rect] of entries) {
    const registered = elements.get(id);
    if (!registered) continue;

    for (const entry of registered) {
      const element = entry.element;

      if (!element.isConnected) {
        registered.delete(entry);
        continue;
      }

      if (entry.role === "object") {
        element.style.transform = `translate(${rect.x}px, ${rect.y}px)`;
      } else {
        element.style.left = `${rect.x}px`;
        element.style.top = `${rect.y}px`;
        element.style.width = `${rect.width}px`;
        element.style.height = `${rect.height}px`;
      }
    }

    if (registered.size === 0) elements.delete(id);
  }

  prune();

  for (const [element, registration] of groupOutlines) {
    updateGroupOutline(element, registration, rects);
  }

  if (selectionHandles.size === 0) return;

  const parts = entries.map(([id, rect]) => ({
    rect,
    rotation: rotations[id] ?? 0,
  }));

  for (const element of selectionHandles) {
    // One item: the handles are rotated by CSS, so they take the plain rect
    const bounds =
      entries.length === 1
        ? entries[0][1]
        : frameBounds(parts, Number(element.dataset.frame ?? 0));
    element.style.left = `${bounds.x}px`;
    element.style.top = `${bounds.y}px`;
    element.style.width = `${bounds.width}px`;
    element.style.height = `${bounds.height}px`;
  }
}

export function restoreDraggedRects(
  rects: Record<string, Rect>,
  rotations?: Record<string, number>,
) {
  applyDraggedRects(rects, rotations);
}
