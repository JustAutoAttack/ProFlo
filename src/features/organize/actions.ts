import { clearSystemClipboard } from "../../ipc/assets";
import {
  appearancesOf,
  placementsIn,
  ROOT_ID,
  type Id,
  type LibraryState,
  type Placement,
} from "@/model/library";
import { autoLayout, type LayoutMode } from "@/model/autoLayout";
import { unionRect, type Rect } from "@/model/space";
import { useClipboardStore } from "@/stores/clipboard";
import { cursor } from "@/stores/cursor";
import { useConfirmStore } from "@/stores/confirm";
import { pushEvent } from "@/stores/feed";
import { noteNext, useLibraryStore } from "@/stores/library";
import { useNavigationStore } from "@/stores/navigation";
import { useSelectionStore } from "@/stores/selection";
import { useSettingsStore } from "@/stores/settings";

const items = (count: number) => `${count} item${count === 1 ? "" : "s"}`;

/** Everything inside a space, including what is inside its nested spaces. */
export function countContents(library: LibraryState, space: Id): number {
  const seen = new Set<Id>();
  function walk(id: Id): number {
    if (seen.has(id)) return 0;
    seen.add(id);
    let count = 0;
    for (const placement of placementsIn(library, id)) {
      count += 1;
      if (library.objects[placement.object]?.kind === "space") {
        count += walk(placement.object);
      }
    }
    return count;
  }
  return walk(space);
}

async function deleteNow(ids: Id[]) {
  noteNext(`Deleted ${items(ids.length)}`);
  await useLibraryStore.getState().deleteItems(ids);
  const gone = new Set(ids.map(String));
  const selection = useSelectionStore.getState();
  selection.setSelected(selection.selected.filter((id) => !gone.has(id)));
}

/**
 * Deletes placements. Deleting a space that holds things asks first, because everything
 * inside goes with it. Anything else is deleted at once. Undo brings it all back.
 */
export function requestDelete(ids: Id[]) {
  const { library } = useLibraryStore.getState();
  const placements = [...new Set(ids)]
    .map((id) => library.placements[id])
    .filter(Boolean);
  if (placements.length === 0) return;
  const chosen = placements.map((placement) => placement.id);

  // Only a space's last appearance takes its contents with it
  const risky = placements.flatMap((placement) => {
    const object = library.objects[placement.object];
    if (object?.kind !== "space") return [];
    const appearances = Object.values(library.placements).filter(
      (other) => other.object === object.id,
    );
    if (appearances.length > 1) return [];
    const count = countContents(library, object.id);
    return count > 0 ? [{ title: object.title, count }] : [];
  });

  if (
    risky.length === 0 ||
    !useSettingsStore.getState().settings.confirmDelete
  ) {
    void deleteNow(chosen);
    return;
  }

  const total = risky.reduce((sum, space) => sum + space.count, 0);
  const only = placements.length === 1;
  useConfirmStore.getState().ask({
    title: only
      ? `Delete “${risky[0].title}”?`
      : `Delete ${items(placements.length)}?`,
    description: only
      ? `It holds ${items(total)}, including everything in its nested spaces. They go to the Trash with it. You can undo this, or restore it from the Trash.`
      : `${risky.length === 1 ? "One of them is a space" : `${risky.length} of them are spaces`} holding ${items(total)} in all, including nested spaces. They go to the Trash with it. You can undo this, or restore it from the Trash.`,
    confirmLabel: only ? "Delete" : `Delete ${items(placements.length)}`,
    destructive: true,
    onConfirm: () => void deleteNow(chosen),
  });
}

/**
 * Moves everything a space holds out into the space around it, where the space was, and
 * removes the empty space. The contents end up selected. One undo step.
 */
export function moveContentsOut(placement: Id) {
  const { library } = useLibraryStore.getState();
  const frame = library.placements[placement];
  const object = frame && library.objects[frame.object];
  if (!frame || object?.kind !== "space") return;
  const children = placementsIn(library, object.id).map((child) => child.id);
  void (async () => {
    await useLibraryStore.getState().dissolveSpace(placement);
    if (!useLibraryStore.getState().error) {
      useSelectionStore.getState().setSelected(children.map(String));
    }
  })();
}

const DUPLICATE_OFFSET = 40;

/** Placements in drawing order, bottom first, so copies keep their stacking. */
function byStacking(placements: Placement[]): Placement[] {
  const stack = (placement: Placement) => placement.order || placement.id;
  return [...placements].sort((a, b) => stack(a) - stack(b) || a.id - b.id);
}

function selectedPlacements(): Placement[] {
  const { library } = useLibraryStore.getState();
  return byStacking(
    useSelectionStore
      .getState()
      .selected.map((id) => library.placements[Number(id)])
      .filter((placement): placement is Placement => Boolean(placement)),
  );
}

function select(ids: Id[]) {
  useSelectionStore.getState().setSelected(ids.map(String));
}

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

type Point = { x: number; y: number };

/**
 * Lays rects out as one block, keeping their arrangement: centered on `at` if given,
 * otherwise to the right of what the space already holds.
 */
function layoutRight(
  library: LibraryState,
  target: Id,
  rects: Rect[],
  exclude: Id[],
  at: Point | null = null,
): Rect[] {
  const box = unionRect(rects);
  const existing = placementsIn(library, target).filter(
    (placement) => !exclude.includes(placement.id),
  );
  const origin = at
    ? { x: at.x - box.width / 2, y: at.y - box.height / 2 }
    : existing.length > 0
      ? {
          x:
            Math.max(
              ...existing.map(
                (placement) => placement.rect.x + placement.rect.width,
              ),
            ) + 50,
          y: Math.min(...existing.map((placement) => placement.rect.y)),
        }
      : { x: 0, y: 0 };
  return rects.map((rect) => ({
    ...rect,
    x: origin.x + rect.x - box.x,
    y: origin.y + rect.y - box.y,
  }));
}

/** Where a paste lands: an explicit space, a point, the pointer over the canvas, or the current space. */
function destination(into?: Id, at?: Point): { target: Id; at: Point | null } {
  if (into !== undefined) return { target: into, at: at ?? null };
  const current = useSelectionStore.getState().space;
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

/** The chain of spaces from Home to `target` by the shortest route, or null if it is in the Trash. */
function routeTo(library: LibraryState, target: Id): Id[] | null {
  const queue: Id[][] = [[ROOT_ID]];
  const seen = new Set<Id>([ROOT_ID]);
  while (queue.length > 0) {
    const route = queue.shift()!;
    const here = route[route.length - 1];
    if (here === target) return route;
    for (const placement of placementsIn(library, here)) {
      const object = library.objects[placement.object];
      if (object?.kind !== "space" || object.trash || seen.has(object.id)) {
        continue;
      }
      seen.add(object.id);
      queue.push([...route, object.id]);
    }
  }
  return null;
}

/** Takes the view to the space an appearance sits in and selects it. */
export function goToPlacement(placement: Id) {
  const { library } = useLibraryStore.getState();
  const found = library.placements[placement];
  if (!found) return;
  const route = routeTo(library, found.space);
  if (!route) return;
  useNavigationStore.getState().goToPath(route);
  // Entering another space clears the selection once the canvas settles, so select after it
  window.setTimeout(
    () => useSelectionStore.getState().setSelected([String(placement)]),
    120,
  );
}

/** For a link: shows where the original is. */
export function goToOriginal(placement: Id) {
  const { library } = useLibraryStore.getState();
  const found = library.placements[placement];
  if (!found) return;
  const original = appearancesOf(library, found.object)[0];
  if (original) goToPlacement(original.id);
}

/** Arranges the selected items in the current space. One undo step. */
export function arrangeSelection(mode: LayoutMode) {
  const here = useSelectionStore.getState().space;
  const chosen = selectedPlacements().filter((item) => item.space === here);
  const changes = autoLayout(chosen, mode);
  if (changes.length === 0) return;
  const store = useLibraryStore.getState();
  if (mode === "stack") void store.stack(changes);
  else void store.setRects(changes);
}

const MIN_ITEM_SIZE = 20;

/** True when the selection is already one group: every item shares the same real group. */
export function isOneGroup(groups: (number | null | undefined)[]): boolean {
  return (
    groups.length > 0 &&
    groups[0] != null &&
    groups.every((group) => group === groups[0])
  );
}

/** The frame that shows `space` inside `parent`, if there is one. */
function frameIn(
  library: LibraryState,
  space: Id,
  parent: Id,
): Placement | undefined {
  return appearancesOf(library, space).find((other) => other.space === parent);
}

/**
 * True when every item sits in the space the canvas is in, and that space has a parent on the
 * path. `path` is the canvas's chain of space ids, outermost first.
 */
export function canRemoveFromSpace(
  library: LibraryState,
  ids: Id[],
  path: Id[],
): boolean {
  if (ids.length === 0 || path.length < 2) return false;
  const here = path[path.length - 1];
  const parent = path[path.length - 2];
  if (!ids.every((id) => library.placements[id]?.space === here)) return false;
  return frameIn(library, here, parent) !== undefined;
}

/**
 * Moves the items out of the space you are in, into its parent, where the space's frame is,
 * keeping their sizes and arrangement. One undo step.
 */
export async function removeFromSpace(ids: Id[], path: Id[]) {
  const store = useLibraryStore.getState();
  const { library } = store;
  if (!canRemoveFromSpace(library, ids, path)) return;
  const here = path[path.length - 1];
  const parent = path[path.length - 2];
  const frame = frameIn(library, here, parent);
  if (!frame) return;
  const chosen = byStacking(
    ids
      .map((id) => library.placements[id])
      .filter((placement): placement is Placement => Boolean(placement)),
  );
  const box = unionRect(chosen.map((placement) => placement.rect));
  noteNext(`Moved ${items(chosen.length)} out of the space`);
  await store.moveItems(
    chosen.map((placement) => ({
      placement: placement.id,
      space: parent,
      rect: {
        ...placement.rect,
        x: frame.rect.x + placement.rect.x - box.x,
        y: frame.rect.y + placement.rect.y - box.y,
      },
    })),
  );
  if (!useLibraryStore.getState().error) select([]);
}

/** Turns every selected item by `delta` degrees about its own center. */
export async function rotateSelection(delta: number) {
  const store = useLibraryStore.getState();
  for (const placement of selectedPlacements()) {
    const next = ((((placement.rotation ?? 0) + delta) % 360) + 360) % 360;
    await store.setRotation(placement.id, next);
  }
}

/**
 * Scales the selection by `factor`. One item scales about its own center. Several scale about
 * the middle of the whole selection, so their arrangement scales with them. One undo step.
 */
export async function scaleSelection(factor: number) {
  const chosen = selectedPlacements();
  if (chosen.length === 0) return;
  const rects = chosen.map((placement) => placement.rect);
  if (rects.some((r) => Math.min(r.width, r.height) * factor < MIN_ITEM_SIZE)) {
    return;
  }
  const box = unionRect(rects);
  const boxCenter = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const single = chosen.length === 1;
  const changes = chosen.map((placement) => {
    const r = placement.rect;
    const own = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    const c = single ? own : boxCenter;
    const center = {
      x: c.x + (own.x - c.x) * factor,
      y: c.y + (own.y - c.y) * factor,
    };
    const width = r.width * factor;
    const height = r.height * factor;
    return {
      placement: placement.id,
      rect: {
        x: center.x - width / 2,
        y: center.y - height / 2,
        width,
        height,
      },
    };
  });
  await useLibraryStore.getState().setRects(changes);
}
