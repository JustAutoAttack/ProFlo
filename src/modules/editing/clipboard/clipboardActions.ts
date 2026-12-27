import { clearSystemClipboard } from "@/ipc/assets";
import type { Id, Placement } from "@/domain/library/library";
import { useClipboardStore } from "@/stores/canvas/clipboard";
import { useCanvasStore } from "@/stores/canvas/canvas";
import { cursor } from "@/stores/canvas/cursor";
import { pushEvent } from "@/stores/ui/feed";
import { noteNext, useLibraryStore } from "@/stores/library/library";
import { useSelectionStore } from "@/stores/canvas/selection";
import {
  byStacking,
  items,
  select,
  selectedPlacements,
  type Point,
} from "../selection/actionHelpers";
import { layoutRight } from "./pasteLayout";

const DUPLICATE_OFFSET = 40;

/** The clipboard's placements that still exist, in drawing order. */
function clipped(): Placement[] {
  const { library } = useLibraryStore.getState();
  return byStacking(
    useClipboardStore
      .getState()
      .placements.map((id) => library.placements[id])
      .filter((placement): placement is Placement => Boolean(placement)),
  );
}

/** Where a paste lands: an explicit space, a point, the pointer over the canvas, or the current space. */
function destination(into?: Id, at?: Point): { target: Id; at: Point | null } {
  if (into !== undefined) return { target: into, at: at ?? null };
  const { active, paths } = useCanvasStore.getState();
  const current =
    paths[active]?.slice(-1)[0] ?? useSelectionStore.getState().space;
  if (at) return { target: current, at };
  if (cursor.space !== null && cursor.world) {
    return { target: cursor.space, at: cursor.world };
  }
  return { target: current, at: null };
}

/** Remembers the selection. Nothing is copied until you paste. */
export function copySelection() {
  const ids = selectedPlacements().map((placement) => placement.id);
  if (ids.length === 0) return;
  useClipboardStore.getState().set(ids, "copy");
  void clearSystemClipboard().catch(() => {});
  pushEvent(`Copied ${items(ids.length)}`);
}

/** Remembers the selection. Nothing moves until you paste. */
export function cutSelection() {
  const ids = selectedPlacements().map((placement) => placement.id);
  if (ids.length === 0) return;
  useClipboardStore.getState().set(ids, "cut");
  void clearSystemClipboard().catch(() => {});
  pushEvent(`Cut ${items(ids.length)}`);
}

/**
 * Pastes where the pointer is (or at `at`). Copied items become independent copies, cut items
 * are moved, even within the same space. Either way the result ends up selected.
 */
export async function pasteClipboard(into?: Id, at?: Point) {
  const { mode } = useClipboardStore.getState();
  if (!mode) return;
  if (into === undefined && useCanvasStore.getState().ids.length === 0) return;
  const sources = clipped();
  if (sources.length === 0) {
    useClipboardStore.getState().clear();
    return;
  }
  const { target, at: where } = destination(into, at);
  const store = useLibraryStore.getState();
  const rects = layoutRight(
    store.library,
    target,
    sources.map((placement) => placement.rect),
    mode === "cut" ? sources.map((placement) => placement.id) : [],
    where,
  );

  if (mode === "cut") {
    const across = sources.flatMap((placement, i) =>
      placement.space !== target
        ? [{ placement: placement.id, space: target, rect: rects[i] }]
        : [],
    );
    const within = sources.flatMap((placement, i) =>
      placement.space === target
        ? [{ placement: placement.id, rect: rects[i] }]
        : [],
    );
    if (across.length > 0) {
      noteNext(`Moved ${items(across.length)}`);
      await store.moveItems(across);
    }
    if (within.length > 0) {
      noteNext(`Moved ${items(within.length)}`);
      await store.setRects(within);
    }
    if (!useLibraryStore.getState().error) {
      useClipboardStore.getState().clear();
      select(sources.map((placement) => placement.id));
    }
    return;
  }

  noteNext(`Pasted ${items(sources.length)}`);
  const created = await store.copyItems(
    sources.map((placement, i) => ({
      placement: placement.id,
      space: target,
      rect: rects[i],
    })),
  );
  if (created.length > 0) select(created);
}

/** Pastes what was copied as more appearances of the same things, sharing their content. */
export async function pasteAsLink(into?: Id, at?: Point) {
  const sources = clipped();
  if (sources.length === 0) return;
  if (into === undefined && useCanvasStore.getState().ids.length === 0) return;
  const { target, at: where } = destination(into, at);
  const store = useLibraryStore.getState();
  const rects = layoutRight(
    store.library,
    target,
    sources.map((placement) => placement.rect),
    [],
    where,
  );
  noteNext(
    `Pasted ${items(sources.length)} as ${sources.length === 1 ? "link" : "links"}`,
  );
  const created = await store.linkItems(
    sources.map((placement, i) => ({
      placement: placement.id,
      space: target,
      rect: rects[i],
    })),
  );
  if (created.length > 0) select(created);
}

/** Makes an independent copy of the selection, just beside it, and selects the copy. */
export async function duplicateSelection() {
  const sources = selectedPlacements();
  if (sources.length === 0) return;
  noteNext(`Duplicated ${items(sources.length)}`);
  const created = await useLibraryStore.getState().copyItems(
    sources.map((placement) => ({
      placement: placement.id,
      space: placement.space,
      rect: {
        ...placement.rect,
        x: placement.rect.x + DUPLICATE_OFFSET,
        y: placement.rect.y + DUPLICATE_OFFSET,
      },
    })),
  );
  if (created.length > 0) select(created);
}

/** Makes a link to the selection, just beside it, and selects the link. */
export async function duplicateSelectionAsLink() {
  const sources = selectedPlacements();
  if (sources.length === 0) return;
  noteNext(
    `Duplicated ${items(sources.length)} as ${sources.length === 1 ? "link" : "links"}`,
  );
  const created = await useLibraryStore.getState().linkItems(
    sources.map((placement) => ({
      placement: placement.id,
      space: placement.space,
      rect: {
        ...placement.rect,
        x: placement.rect.x + DUPLICATE_OFFSET,
        y: placement.rect.y + DUPLICATE_OFFSET,
      },
    })),
  );
  if (created.length > 0) select(created);
}

/** Moves the selection to a point in the current space, keeping its arrangement. */
export async function moveSelectionHere(at: Point) {
  const sources = selectedPlacements();
  if (sources.length === 0) return;
  const { target } = destination(undefined, at);
  const store = useLibraryStore.getState();
  const rects = layoutRight(
    store.library,
    target,
    sources.map((placement) => placement.rect),
    [],
    at,
  );
  noteNext(`Moved ${items(sources.length)}`);
  // One call for everything, so it is one undo step
  if (sources.some((placement) => placement.space !== target)) {
    await store.moveItems(
      sources.map((placement, i) => ({
        placement: placement.id,
        space: target,
        rect: rects[i],
      })),
    );
  } else {
    await store.setRects(
      sources.map((placement, i) => ({
        placement: placement.id,
        rect: rects[i],
      })),
    );
  }
  if (!useLibraryStore.getState().error) {
    select(sources.map((placement) => placement.id));
  }
}
