import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { Link2 } from "lucide-react";
import {
  DEFAULT_TEXT,
  strokePath,
  type DrawingData,
} from "../../model/annotations";
import { useBrushStore } from "../../stores/brush";
import { useBatchRenameStore } from "../../stores/batchRename";
import { selectionCss, useFocusStore } from "../../features/focus/focus";
import { usePlainColorsStore } from "../../stores/plainColors";
import { useStepStore } from "../../stores/steps";
import {
  getCanvasTool,
  setCanvasTool,
  useCanvasTool,
  useViewportStore,
} from "../../stores/viewport";
import { matches, idForMouseEvent } from "../../features/shortcuts/store";
import { type ShortcutId } from "../../features/shortcuts/registry";
import {
  findChildItem,
  unionRect,
  type ChildSpaceItem,
  type Rect,
  type SpaceItem,
  type SpaceStore,
} from "../../model/space";
import { isLinkPlacement } from "../../model/library";
import { cursor } from "../../stores/cursor";
import { useLibraryStore } from "../../stores/library";
import { useNavigationStore } from "../../stores/navigation";
import { useSelectionStore } from "../../stores/selection";
import { useSessionStore } from "../../stores/session";
import { useSettingsStore } from "../../stores/settings";
import { unlockKeyName } from "../../model/settings";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  pan,
  screenToWorld,
  zoomAt,
  type Camera,
  type Point,
} from "../camera/camera";
import { glide, glideDuration } from "../camera/glide";
import {
  currentSpace,
  homeCameraFor,
  isClose,
  restoreNav,
  validChain,
  validPath,
  type Nav,
} from "../camera/nav";
import {
  coverRect,
  coversViewport,
  fitRect,
  rebaseIn,
  rebaseOut,
  type Size,
} from "../camera/rebase";
import { realAffine } from "../camera/unfold";
import { useImageImport } from "../interaction/useImageImport";
import {
  HANDLE_PX,
  findItem,
  handlePoint,
  hitHandle,
  hitItem,
  overlaps,
  rectFromPoints,
  resizeRect,
  sameRect,
  visibleHandles,
  withGroups,
  type DragState,
  type Menu,
  type Renaming,
} from "../interaction/items";
import { CanvasContextMenu } from "./CanvasContextMenu";
import { useDefaultColors } from "./defaultColors";
import { useLookStore } from "../../stores/look";
import { ImageNamesContext } from "./imageNamesContext";
import { RenameInput } from "./RenameInput";
import { TextEditor } from "./TextEditor";
import { SpaceItems } from "./SpaceItems";
import ZoomPanel from "./ZoomPanel";
import { GRID_CELL, gridScale, canvasColor, gridColor } from "./spaceStyle";
import { ScreenGrid, gridSteps } from "./GridLines";
import { DashedRect } from "./DashedRect";
import DrawingHighlight from "./DrawingHighlight";
import EraserCursor from "./EraserCursor";
import RadialMenu from "../../features/radial/RadialMenu";
import {
  registerCanvasHandle,
  type CanvasHandle,
} from "../../stores/canvasHandles";
import { useRadialStore } from "../../stores/radial";
import { drawingHit } from "../interaction/eraser";
import { useEraserStore } from "../../stores/eraser";
import { useErasingStore } from "../../stores/erasing";
import { useSettingsStore as useGridSettings } from "../../stores/settings";

const ZOOM_STEP = 1.25;
const EXIT_PRESSURE = 0.5; // total log-zoom pushed past the floor (3 wheel notches)
const PRESSURE_RESET_MS = 600; // pressure fades if you stop pushing
const TRANSITION_LOCK_MS = 400; // ignore leftover momentum right after leaving
const EXIT_PADDING = 0.24; // how much of the viewport the frame fills after leaving: small enough to be a plain thumbnail again
const ROOT_FLOOR = 0.4; // the root may zoom out to this fraction of "everything fits"
const INNER_FLOOR = 0.1; // inside a space you may zoom out well past its contents
const MAX_REL_ZOOM = 32; // hard stop inside a space: 3200% of its home view

const MIN_ITEM = 20; // smallest width or height a resize can reach, in the space's own units
const SELECT_DEFAULT = "var(--cta, hsl(215 90% 55%))";
const GROUP_COLOR = "var(--primary, hsl(215 90% 55%))";
const HOVER_ENTER_MS = 600;
const ROTATE_STEM_PX = 28; // distance of the rotation knob above the top edge
const ROTATE_KNOB_PX = 12;
const ROTATE_SNAP = 15; // degrees, while Shift is held
const LINK_COLOR = "hsl(280 70% 58%)";

/** A point turned back by the item's rotation, so it can be tested against the unturned rect. */
function unturn(point: Point, item: SpaceItem): Point {
  const turn = item.rotation ?? 0;
  if (!turn) return point;
  const cx = item.home.x + item.home.width / 2;
  const cy = item.home.y + item.home.height / 2;
  const r = (-turn * Math.PI) / 180;
  const dx = point.x - cx;
  const dy = point.y - cy;
  return {
    x: cx + dx * Math.cos(r) - dy * Math.sin(r),
    y: cy + dx * Math.sin(r) + dy * Math.cos(r),
  };
}

/** A border painted with the CTA gradient, `width` thick, inside the element's box. */
function gradientBorder(width: number, flat?: string | null): CSSProperties {
  if (flat) return { boxShadow: `inset 0 0 0 ${width}px ${flat}` };
  return {
    boxSizing: "border-box",
    border: `${width}px solid transparent`,
    background:
      "var(--cta-gradient, linear-gradient(var(--cta), var(--cta))) border-box",
    WebkitMask:
      "linear-gradient(#000 0 0) padding-box, linear-gradient(#000 0 0)",
    WebkitMaskComposite: "xor",
    mask: "linear-gradient(#000 0 0) padding-box, linear-gradient(#000 0 0)",
    maskComposite: "exclude",
  };
}

/** True when the event started inside a panel drawn over the canvas. */
function fromOverlay(target: EventTarget | null) {
  return target instanceof Element && target.closest("[data-overlay]") !== null;
}

/** The lowest zoom allowed in the space at the end of `path`. */
function zoomFloorFor(store: SpaceStore, path: string[], viewport: Size) {
  const home = homeCameraFor(store, path, viewport);
  return home
    ? home.zoom * INNER_FLOOR
    : fitRect(store.spaces[store.rootId].bounds, viewport).zoom * ROOT_FLOOR;
}

/** The zoom that counts as 100%: a space's home view, or everything fitted at Home. */
function zoomBaseFor(store: SpaceStore, path: string[], viewport: Size) {
  const home = homeCameraFor(store, path, viewport);
  return home
    ? home.zoom
    : fitRect(store.spaces[store.rootId].bounds, viewport, 0.9).zoom;
}

export default function SpaceCanvas({
  store,
  viewportId,
}: {
  store: SpaceStore;
  viewportId: string;
}) {
  const active = useViewportStore((state) => state.active === viewportId);
  const ref = useRef<HTMLDivElement>(null);
  const lastPointer = useRef<Point | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const marqueeRef = useRef<{ start: Point; base: string[] } | null>(null);
  const hoverRef = useRef<{ id: string | null; timer: number }>({
    id: null,
    timer: 0,
  });
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [carry, setCarry] = useState<{
    items: SpaceItem[];
    from: string;
  } | null>(null);
  const spaceHeld = useRef(false);
  const selected = useSelectionStore((state) => state.selected);
  const selectionChoice = useFocusStore((state) => state.selectionColor);
  const focusNeutral = useFocusStore(
    (state) => state.on && state.disableAccent,
  );
  const plainOn = usePlainColorsStore((state) => state.on);
  const plainChoice = useFocusStore((state) => state.plainSelectionColor);
  const flat = focusNeutral
    ? selectionCss(selectionChoice)
    : plainOn
      ? selectionCss(plainChoice)
      : null;
  const SELECT_COLOR = flat ?? SELECT_DEFAULT;

  const tool = useCanvasTool(viewportId);
  const brush = useBrushStore();
  const colors = useDefaultColors();
  // Redraw the current space when a space color or Plain colors changes
  useLookStore((state) => state.version);
  const brushRef = useRef<{ points: Point[] } | null>(null);
  const [live, setLive] = useState<Point[] | null>(null);
  const [editing, setEditing] = useState<{ id: string; fresh: boolean } | null>(
    null,
  );
  const selectedRef = useRef<string[]>(selected);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const sizeRef = useRef<Size>(size);

  const [nav, setNav] = useState<Nav>({
    path: [store.rootId],
    camera: { x: 0, y: 0, zoom: 1 },
  });
  const navRef = useRef<Nav>(nav);

  const cancelRef = useRef<(() => void) | null>(null);
  const transitioningRef = useRef(false);
  const [gliding, setGliding] = useState(false);
  const [blur, setBlur] = useState(false);
  const showNames = useSettingsStore((state) => state.settings.showNames);
  const [panMode, setPanMode] = useState(false);
  const [grabbing, setGrabbing] = useState(false);
  // Eraser: drawings the pointer has passed over, deleted together on release
  const eraseRef = useRef<Set<string> | null>(null);
  const lastEraseRef = useRef<Point | null>(null);
  const [erasing, setErasing] = useState<string[]>([]);
  const [renaming, setRenaming] = useState<Renaming | null>(null);
  const [drag, setDrag] = useState<Record<string, Rect> | null>(null);
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  // Alt-drag links instead of moving: the originals stay put and a ghost follows the pointer
  const linkRef = useRef(false);
  const [linking, setLinking] = useState(false);
  // Dragging the rotation knob: the live angle is drawn, and saved once on release
  const rotateRef = useRef<{
    id: string;
    center: Point;
    degrees: number;
  } | null>(null);
  const [rotPreview, setRotPreview] = useState<{
    id: string;
    degrees: number;
  } | null>(null);
  const library = useLibraryStore((state) => state.library);

  const pressure = useRef({ value: 0, at: 0, lockUntil: 0 });
  // Which modifier keys are down right now, so zooming out can tell if exit is unlocked
  const modsHeld = useRef({ alt: false, ctrl: false, meta: false });
  const unlockKey = useSettingsStore((state) => state.settings.zoomUnlockKey);
  const [pressureShown, setPressureShown] = useState(0);
  const pressureTimer = useRef<number | undefined>(undefined);
  const images = useImageImport(store, ref, navRef, sizeRef);

  // The ref is the source of truth for event handlers; state drives rendering
  const commit = useCallback((next: Nav) => {
    navRef.current = next;
    setNav(next);
  }, []);

  const select = useCallback((ids: string[]) => {
    selectedRef.current = ids;
    useSelectionStore.getState().setSelected(ids);
  }, []);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  const cancelGlide = useCallback(() => {
    cancelRef.current?.();
    cancelRef.current = null;
    transitioningRef.current = false;
    setGliding(false);
  }, []);

  const startGlide = useCallback(
    (from: Camera, to: Camera, after?: () => void, transition = false) => {
      cancelGlide();
      transitioningRef.current = transition;
      setGliding(true);
      cancelRef.current = glide(
        from,
        to,
        glideDuration(from, to),
        (camera) => commit({ ...navRef.current, camera }),
        () => {
          cancelRef.current = null;
          transitioningRef.current = false;
          setGliding(false);
          after?.(); // may start another glide, so this comes last
        },
      );
    },
    [cancelGlide, commit],
  );

  // The tree, breadcrumbs and buttons ask the canvas to go somewhere through the navigation store
  useEffect(() => {
    return useNavigationStore.subscribe((state, previous) => {
      const target = state.target;
      if (!target || target === previous.target) return;
      if (useViewportStore.getState().active !== viewportId) return;
      const viewport = sizeRef.current;
      if (viewport.width === 0) return;
      cancelGlide();

      if (target.kind === "path") {
        const path = validChain(store, target.path.map(String));
        if (!path) return;
        const space = currentSpace(store, path);
        commit({
          path,
          camera:
            homeCameraFor(store, path, viewport) ??
            fitRect(space.bounds, viewport, 0.9),
        });
        select([]);
        return;
      }

      const found = findItem(store, String(target.placement));
      if (!found) return;
      const { path, item } = found;
      if (item.kind === "space") {
        // Open it
        const inside = [...path, item.spaceId];
        commit({
          path: inside,
          camera:
            homeCameraFor(store, inside, viewport) ??
            fitRect(store.spaces[item.spaceId].bounds, viewport, 0.9),
        });
        select([]);
      } else {
        // Bring the object into view
        commit({ path, camera: fitRect(item.home, viewport, 0.4) });
        select([item.id]);
      }
    });
  }, [store, cancelGlide, commit, select, viewportId]);

  const showPressure = useCallback((value: number) => {
    setPressureShown(value);
    window.clearTimeout(pressureTimer.current);
    if (value > 0) {
      pressureTimer.current = window.setTimeout(
        () => setPressureShown(0),
        PRESSURE_RESET_MS,
      );
    }
  }, []);

  /** Glide until the frame fills the screen (it unfolds on the way), then step inside. */
  const enterSpace = useCallback(
    (item: ChildSpaceItem) => {
      const { camera } = navRef.current;
      const child = store.spaces[item.spaceId];
      startGlide(
        camera,
        coverRect(item.home, sizeRef.current),
        () => {
          const current = navRef.current;
          commit({
            path: [...current.path, item.spaceId],
            camera: rebaseIn(
              current.camera,
              realAffine(child, item.home, sizeRef.current),
            ),
          });
        },
        true,
      );
    },
    [commit, startGlide, store],
  );

  /** Settle on the home view, step out to the parent (the picture does not change), then glide back a little. */
  const exitSpace = useCallback(() => {
    const current = navRef.current;
    if (current.path.length < 2) return;
    const child = currentSpace(store, current.path);
    const item = findChildItem(
      store.spaces[current.path[current.path.length - 2]],
      child.id,
    );
    if (!item) return;

    const viewport = sizeRef.current;
    const map = realAffine(child, item.home, viewport);
    const home = rebaseIn(coverRect(item.home, viewport), map);

    const stepOut = () => {
      const now = navRef.current;
      const camera = rebaseOut(now.camera, map);
      commit({ path: now.path.slice(0, -1), camera });
      startGlide(
        camera,
        fitRect(item.home, viewport, EXIT_PADDING),
        undefined,
        true,
      );
    };

    cancelGlide();
    if (isClose(current.camera, home)) stepOut();
    else startGlide(current.camera, home, stepOut, true);
  }, [cancelGlide, commit, startGlide, store]);

  const applyZoom = useCallback(
    (anchor: Point, factor: number) => {
      const current = navRef.current;
      const viewport = sizeRef.current;
      if (viewport.width === 0) return;

      const now = performance.now();
      const state = pressure.current;

      // Inside a space the floor is a bit below the home view; the root may go further still
      const home = homeCameraFor(store, current.path, viewport);
      const inSpace = home !== null;
      const floor = home
        ? home.zoom * INNER_FLOOR
        : fitRect(store.spaces[store.rootId].bounds, viewport).zoom *
          ROOT_FLOOR;

      let applied = factor;
      if (factor < 1 && current.camera.zoom * factor < floor) {
        // Pushing past "fully zoomed out": hold at the floor and build up pressure
        applied = Math.min(1, Math.max(factor, floor / current.camera.zoom));
        const unlocked =
          modsHeld.current[useSettingsStore.getState().settings.zoomUnlockKey];
        if (inSpace && unlocked && now >= state.lockUntil) {
          if (now - state.at > PRESSURE_RESET_MS) state.value = 0;
          state.at = now;
          state.value += Math.log(applied / factor);
          if (state.value >= EXIT_PRESSURE) {
            state.value = 0;
            state.lockUntil = now + TRANSITION_LOCK_MS;
            showPressure(0);
            exitSpace();
            return;
          }
          showPressure(state.value / EXIT_PRESSURE);
        }
      } else if (factor > 1 && state.value > 0) {
        state.value = 0;
        showPressure(0);
      }

      // Hard stop at 3200% of the space's home view, except while aiming at a child space,
      // which has to stay reachable however small it is
      const base = zoomBaseFor(store, current.path, viewport);
      const overSpace =
        hitItem(
          currentSpace(store, current.path).items,
          screenToWorld(current.camera, anchor),
        )?.kind === "space";
      const ceiling = Math.max(
        overSpace ? MAX_ZOOM : base * MAX_REL_ZOOM,
        current.camera.zoom,
      );

      let camera =
        applied === 1
          ? current.camera
          : zoomAt(
              current.camera,
              anchor,
              applied,
              Math.min(MIN_ZOOM, floor),
              ceiling,
            );
      let path = current.path;

      // Zoomed far enough into a child that it fills the viewport: step inside it
      for (let i = 0; i < 4; i++) {
        const space = currentSpace(store, path);

        let hit: ChildSpaceItem | null = null;
        for (const item of space.items) {
          if (
            item.kind === "space" &&
            coversViewport(camera, item.home, viewport)
          )
            hit = item;
        }
        if (!hit) break;
        camera = rebaseIn(
          camera,
          realAffine(store.spaces[hit.spaceId], hit.home, viewport),
        );
        path = [...path, hit.spaceId];
      }

      commit({ path, camera });
    },
    [commit, exitSpace, showPressure, store],
  );

  /** Zooms all the way out to the home view, staying in the current space. */
  const fitView = useCallback(() => {
    const viewport = sizeRef.current;
    if (viewport.width === 0) return;
    if (transitioningRef.current || dragRef.current) return;
    const current = navRef.current;
    const path = validPath(store, current.path);
    const target =
      homeCameraFor(store, path, viewport) ??
      fitRect(store.spaces[store.rootId].bounds, viewport, 0.9);
    startGlide(current.camera, target);
  }, [startGlide, store]);

  /** Zooms about the middle of the view. Zooming out stops at the floor and never leaves. */
  const zoomBy = useCallback(
    (factor: number) => {
      const viewport = sizeRef.current;
      if (viewport.width === 0) return;
      if (transitioningRef.current || dragRef.current) return;
      cancelGlide();
      const anchor = { x: viewport.width / 2, y: viewport.height / 2 };
      if (factor >= 1) {
        applyZoom(anchor, factor);
        return;
      }
      const current = navRef.current;
      const floor = zoomFloorFor(
        store,
        validPath(store, current.path),
        viewport,
      );
      const min = Math.min(floor, current.camera.zoom);
      commit({
        ...current,
        camera: zoomAt(current.camera, anchor, factor, min),
      });
    },
    [applyZoom, cancelGlide, commit, store],
  );

  /** Sets the zoom to a percentage of the home view. */
  const setZoomPercent = useCallback(
    (percent: number) => {
      const current = navRef.current;
      const path = validPath(store, current.path);
      const floor = zoomFloorFor(store, path, sizeRef.current);
      zoomBy((floor * (1 + percent / 100)) / current.camera.zoom);
    },
    [store, zoomBy],
  );

  const createSpaceAt = useCallback(
    (center: Point) => {
      const { path, camera } = navRef.current;
      const parent = currentSpace(store, validPath(store, path));
      const width = (sizeRef.current.width / camera.zoom) * 0.08;
      const height = width * 0.7;
      void useLibraryStore
        .getState()
        .createSpace(Number(parent.id), "New space", {
          x: center.x - width / 2,
          y: center.y - height / 2,
          width,
          height,
        });
    },
    [store],
  );

  /** Glide into the hovered space, then carry the dragged items in with the pointer. */
  const carryInto = useCallback(
    (item: ChildSpaceItem) => {
      const dragging = dragRef.current;
      if (!dragging || dragging.mode !== "move") return;
      hoverRef.current = { id: null, timer: 0 };
      setHoverId(null);
      dragging.suspended = true;

      // The items keep their place and size on screen through the glide
      const before = navRef.current.camera;
      const screens: Record<string, Rect> = {};
      for (const [id, r] of Object.entries(dragging.rects)) {
        screens[id] = {
          x: before.x + r.x * before.zoom,
          y: before.y + r.y * before.zoom,
          width: r.width * before.zoom,
          height: r.height * before.zoom,
        };
      }

      const child = store.spaces[item.spaceId];
      startGlide(
        before,
        coverRect(item.home, sizeRef.current),
        () => {
          const current = navRef.current;
          const camera = rebaseIn(
            current.camera,
            realAffine(child, item.home, sizeRef.current),
          );
          commit({ path: [...current.path, item.spaceId], camera });
          if (dragRef.current !== dragging) return; // released during the glide

          const rects: Record<string, Rect> = {};
          for (const [id, s] of Object.entries(screens)) {
            rects[id] = {
              x: (s.x - camera.x) / camera.zoom,
              y: (s.y - camera.y) / camera.zoom,
              width: s.width / camera.zoom,
              height: s.height / camera.zoom,
            };
          }
          dragging.origins = rects;
          dragging.rects = rects;
          dragging.start = screenToWorld(camera, dragging.screen);
          dragging.space = item.spaceId;
          dragging.suspended = false;
          setDrag(rects);
          setCarry({ items: dragging.carried, from: dragging.fromSpace });
        },
        true,
      );
    },
    [commit, startGlide, store],
  );

  const startRename = useCallback(
    (object: number, title: string, x: number, y: number) => {
      setMenu(null);
      setRenaming({ object, title, x, y });
    },
    [setMenu, setRenaming],
  );

  /**
   * One selected item is renamed in place. Several open the batch rename dialog.
   * Nothing selected does nothing, and links are never renamed.
   */
  const renameSelection = useCallback(() => {
    const ids = selectedRef.current;
    if (ids.length === 0) return;

    const { path, camera } = navRef.current;
    const current = currentSpace(store, validPath(store, path));
    const library = useLibraryStore.getState().library;

    const chosen = current.items.filter(
      (entry) =>
        ids.includes(entry.id) && !isLinkPlacement(library, Number(entry.id)),
    );

    if (ids.length === 1) {
      const item = chosen[0];
      if (!item) return;
      const placement = library.placements[Number(item.id)];
      const object = placement ? library.objects[placement.object] : undefined;
      if (!object) return;
      startRename(
        object.id,
        object.title,
        camera.x + item.home.x * camera.zoom,
        camera.y + item.home.y * camera.zoom,
      );
      return;
    }

    // Reading order, one entry per object
    const seen = new Set<number>();
    const targets: { object: number; title: string }[] = [];
    [...chosen]
      .sort((a, b) => a.home.y - b.home.y || a.home.x - b.home.x)
      .forEach((item) => {
        const placement = library.placements[Number(item.id)];
        const object = placement
          ? library.objects[placement.object]
          : undefined;
        if (!object || seen.has(object.id)) return;
        seen.add(object.id);
        targets.push({ object: object.id, title: object.title });
      });

    if (targets.length > 1) {
      setMenu(null);
      useBatchRenameStore.getState().open(targets);
    }
  }, [setMenu, startRename, store]);

  // An undo can remove the space you are standing in: step back to the nearest one that remains
  useEffect(() => {
    const { path } = navRef.current;
    const kept = validPath(store, path);
    if (kept.length === path.length) return;
    cancelGlide();
    const space = store.spaces[kept[kept.length - 1]];
    commit({
      path: kept,
      camera: fitRect(space.bounds, sizeRef.current, 0.9),
    });
  }, [store, commit, cancelGlide]);

  const pathKey = validPath(store, nav.path).join("/");
  const currentId = pathKey.split("/").slice(-1)[0];
  useEffect(() => {
    if (!active) return;
    // A selection being carried into a space stays selected
    useSelectionStore
      .getState()
      .setSpace(Number(currentId), dragRef.current !== null);
  }, [currentId, active]);

  // Tell the breadcrumbs where we are
  useEffect(() => {
    const ids = pathKey.split("/").map(Number);
    useViewportStore.getState().setPath(viewportId, ids);
    if (active) useNavigationStore.getState().setPath(ids);
  }, [pathKey, active, viewportId]);

  // Remember where we are, so the next launch picks up here. Waits for the first measure,
  // because before that the camera is a placeholder and would overwrite the saved view.
  const measured = size.width > 0;
  useEffect(() => {
    if (!measured) return;
    useSessionStore
      .getState()
      .setNav(viewportId, validPath(store, nav.path).map(Number), nav.camera);
  }, [measured, nav, store, viewportId]);

  // Measure the viewport. On the first measure, pick up where the person left off,
  // or fit the root's contents if that place is gone or there is nothing saved.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const first = sizeRef.current.width === 0;
      sizeRef.current = { width, height };
      setSize({ width, height });
      if (first && width > 0) {
        // A canvas opened on a space starts there, not at a saved view
        const asked = useViewportStore.getState().takeOpening(viewportId);
        const opening = asked ? validChain(store, asked.map(String)) : null;
        const saved = useSessionStore.getState().viewFor(viewportId);
        const restored = opening
          ? {
              path: opening,
              camera:
                homeCameraFor(store, opening, { width, height }) ??
                fitRect(
                  currentSpace(store, opening).bounds,
                  { width, height },
                  0.9,
                ),
            }
          : saved
            ? restoreNav(store, saved)
            : null;
        if (restored) {
          commit(restored);
        } else {
          const bounds = store.spaces[store.rootId].bounds;
          commit({
            path: [store.rootId],
            camera: fitRect(bounds, { width, height }, 0.9),
          });
        }
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [commit, store, viewportId]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    // Added by hand because React's onWheel cannot call preventDefault
    function onWheel(event: WheelEvent) {
      if (fromOverlay(event.target)) return;
      event.preventDefault();
      if (transitioningRef.current || dragRef.current) return;
      cancelGlide();
      const bounds = element!.getBoundingClientRect();
      const anchor = {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
      };
      const { deltaX, deltaY, deltaMode, ctrlKey } = event;

      if (ctrlKey) {
        // Trackpad pinch: smooth zoom
        const delta = Math.max(-25, Math.min(25, deltaY));
        applyZoom(anchor, Math.exp(-delta * 0.01));
      } else if (deltaMode !== 0 || (deltaX === 0 && Math.abs(deltaY) >= 50)) {
        // Looks like a mouse wheel notch: one zoom step
        applyZoom(anchor, deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP);
      } else {
        // Trackpad two-finger scroll: pan
        const current = navRef.current;
        commit({ ...current, camera: pan(current.camera, -deltaX, -deltaY) });
      }
    }

    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [applyZoom, cancelGlide, commit]);

  // Track which modifiers are held. Read from key events, not from the wheel event,
  // because a trackpad pinch also reports ctrlKey without any key being pressed.
  useEffect(() => {
    const held = modsHeld.current;
    function sync(event: KeyboardEvent) {
      held.alt = event.altKey;
      held.ctrl = event.ctrlKey;
      held.meta = event.metaKey;
    }
    function clear() {
      held.alt = false;
      held.ctrl = false;
      held.meta = false;
    }
    window.addEventListener("keydown", sync, true);
    window.addEventListener("keyup", sync, true);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", sync, true);
      window.removeEventListener("keyup", sync, true);
      window.removeEventListener("blur", clear);
    };
  }, []);

  // Hold Space to pan, Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z or Ctrl+Y redoes, B toggles blur
  // while gliding, I toggles image labels, Escape closes the menu or leaves the current space,
  // N creates a space in the middle of the view, R renames
  useEffect(() => {
    function releaseSpace() {
      spaceHeld.current = false;
      setPanMode(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (useViewportStore.getState().active !== viewportId) return;
      const target = event.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      if (document.querySelector('[role="dialog"]')) return;

      if (event.code === "Space") {
        event.preventDefault();
        const focused = document.activeElement;
        if (focused instanceof HTMLElement && focused !== document.body) {
          focused.blur();
        }
        spaceHeld.current = true;
        setPanMode(true);
        return;
      }

      if (event.metaKey || event.ctrlKey) {
        const key = event.key.toLowerCase();
        if (key === "z" && !event.shiftKey) {
          event.preventDefault();
          void useLibraryStore.getState().undo();
        } else if ((key === "z" && event.shiftKey) || key === "y") {
          event.preventDefault();
          void useLibraryStore.getState().redo();
        }
        if (key === "z" || key === "y") return;
      }

      if (matches(event, "view.radialMenu")) {
        event.preventDefault();

        const bounds = ref.current?.getBoundingClientRect();

        if (bounds) {
          useRadialStore
            .getState()
            .open(
              viewportId,
              bounds.left + bounds.width / 2,
              bounds.top + bounds.height / 2,
            );
        }

        return;
      }

      if (matches(event, "view.blur")) setBlur((value) => !value);
      if (matches(event, "view.fit")) fitView();

      if (matches(event, "view.focusSelection")) {
        event.preventDefault();
        const current = navRef.current;
        const items = currentSpace(store, validPath(store, current.path)).items;
        const chosen = items.filter((item) =>
          selectedRef.current.includes(item.id),
        );
        if (chosen.length > 0 && sizeRef.current.width > 0) {
          startGlide(
            current.camera,
            fitRect(
              unionRect(chosen.map((item) => item.home)),
              sizeRef.current,
              0.65,
            ),
          );
        }
      }

      if (matches(event, "view.zoomIn")) zoomBy(ZOOM_STEP);
      if (matches(event, "view.zoomOut")) zoomBy(1 / ZOOM_STEP);
      if (matches(event, "view.names")) {
        const { settings, update } = useSettingsStore.getState();
        update({ showNames: !settings.showNames });
      }
      if (event.key === "Escape") {
        if (menu) setMenu(null);
        else if (getCanvasTool(viewportId) !== "select") {
          setCanvasTool(viewportId, "select");
        } else exitSpace();
      }

      if (matches(event, "organize.newSpace")) {
        event.preventDefault();
        const { camera } = navRef.current;
        const viewport = sizeRef.current;
        createSpaceAt(
          screenToWorld(camera, {
            x: viewport.width / 2,
            y: viewport.height / 2,
          }),
        );
      }

      if (matches(event, "organize.rename")) {
        event.preventDefault();
        renameSelection();
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      if (event.code === "Space") releaseSpace();
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", releaseSpace);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseSpace);
    };
  }, [
    createSpaceAt,
    exitSpace,
    fitView,
    menu,
    renameSelection,
    startGlide,
    store,
    viewportId,
    zoomBy,
  ]);

  function startTextEdit(id: string, fresh: boolean) {
    select([id]);
    setEditing({ id, fresh });
  }

  async function createText(at: Point) {
    const zoom = navRef.current.camera.zoom;
    const size = 20 / zoom;
    const parent = Number(validPath(store, navRef.current.path).slice(-1)[0]);
    const placement = await useLibraryStore
      .getState()
      .createContent(
        parent,
        "text",
        "Text",
        JSON.stringify({ ...DEFAULT_TEXT, size }),
        { x: at.x, y: at.y, width: size * 10, height: size * 1.9 },
      );
    if (placement !== null) {
      setCanvasTool(viewportId, "select");
      startTextEdit(String(placement), true);
    }
  }

  // Lets quick slots create objects and set the zoom on this canvas
  const handleRef = useRef<CanvasHandle | null>(null);
  useEffect(() => {
    handleRef.current = {
      createAt: (kind, client) => {
        const box = ref.current?.getBoundingClientRect();
        if (!box) return;
        const screen = client
          ? { x: client.x - box.left, y: client.y - box.top }
          : { x: box.width / 2, y: box.height / 2 };
        const world = screenToWorld(navRef.current.camera, screen);
        if (kind === "text") void createText(world);
        else void createSpaceAt(world);
      },
      setZoomPercent,
    };
  });
  useEffect(
    () =>
      registerCanvasHandle(viewportId, {
        createAt: (kind, client) => handleRef.current?.createAt(kind, client),
        setZoomPercent: (percent) => handleRef.current?.setZoomPercent(percent),
      }),
    [viewportId],
  );

  function finishStroke(points: Point[]) {
    const zoom = navRef.current.camera.zoom;
    const width = brush.size / zoom;
    const pts =
      points.length === 1
        ? [points[0], { x: points[0].x + 0.01 / zoom, y: points[0].y }]
        : points;
    const xs = pts.map((point) => point.x);
    const ys = pts.map((point) => point.y);
    const pad = width / 2;
    const minX = Math.min(...xs) - pad;
    const minY = Math.min(...ys) - pad;
    const rect = {
      x: minX,
      y: minY,
      width: Math.max(Math.max(...xs) + pad - minX, width),
      height: Math.max(Math.max(...ys) + pad - minY, width),
    };
    const r6 = (v: number) => Number(v.toPrecision(6));
    const data: DrawingData = {
      width: r6(rect.width),
      height: r6(rect.height),
      strokes: [
        {
          color: brush.color,
          size: r6(width),
          points: pts.flatMap((point) => [
            r6(point.x - rect.x),
            r6(point.y - rect.y),
          ]),
        },
      ],
    };
    const parent = Number(validPath(store, navRef.current.path).slice(-1)[0]);
    void useLibraryStore
      .getState()
      .createContent(parent, "drawing", "Drawing", JSON.stringify(data), rect)
      .then(() => setLive(null));
  }

  /** Marks the drawing under `world`, if any, for deletion. */
  function eraseAt(world: Point) {
    const marked = eraseRef.current;
    if (!marked) return;
    const nav = navRef.current;
    const items = currentSpace(store, validPath(store, nav.path)).items;
    const radius = useEraserStore.getState().size / 2 / nav.camera.zoom;
    // Test along the way from the last point too, so a fast stroke cannot skip over a line
    const last = lastEraseRef.current;
    lastEraseRef.current = world;
    const probes: Point[] = [world];
    if (last) {
      const distance = Math.hypot(world.x - last.x, world.y - last.y);
      const steps = Math.min(
        80,
        Math.ceil(distance / Math.max(radius / 2, 1e-4)),
      );
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        probes.push({
          x: last.x + (world.x - last.x) * t,
          y: last.y + (world.y - last.y) * t,
        });
      }
    }
    let changed = false;
    for (const item of items) {
      if (item.kind !== "drawing" || marked.has(item.id)) continue;
      const touched = probes.some((probe) =>
        drawingHit(item.home, item.rotation ?? 0, item.drawing, probe, radius),
      );
      if (touched) {
        marked.add(item.id);
        changed = true;
      }
    }
    if (changed) {
      setErasing([...marked]);
      useErasingStore.getState().set([...marked]);
    }
  }

  function executeMouseShortcut(
    id: ShortcutId,
    event: PointerEvent<HTMLDivElement>,
  ): boolean {
    switch (id) {
      case "view.radialMenu":
        useRadialStore
          .getState()
          .open(viewportId, event.clientX, event.clientY);
        return true;

      case "view.blur":
        setBlur((value) => !value);
        return true;

      case "view.fit":
        fitView();
        return true;

      case "view.focusSelection": {
        const current = navRef.current;
        const items = currentSpace(store, validPath(store, current.path)).items;

        const chosen = items.filter((item) =>
          selectedRef.current.includes(item.id),
        );

        if (chosen.length > 0 && sizeRef.current.width > 0) {
          startGlide(
            current.camera,
            fitRect(
              unionRect(chosen.map((item) => item.home)),
              sizeRef.current,
              0.65,
            ),
          );
        }

        return true;
      }

      case "view.zoomIn":
        zoomBy(ZOOM_STEP);
        return true;

      case "view.zoomOut":
        zoomBy(1 / ZOOM_STEP);
        return true;

      case "view.names": {
        const { settings, update } = useSettingsStore.getState();
        update({ showNames: !settings.showNames });
        return true;
      }

      case "organize.newSpace": {
        const { camera } = navRef.current;
        const box = ref.current?.getBoundingClientRect();

        createSpaceAt(
          screenToWorld(camera, {
            x: event.clientX - (box?.left ?? 0),
            y: event.clientY - (box?.top ?? 0),
          }),
        );

        return true;
      }

      case "organize.rename":
        renameSelection();
        return true;

      default:
        return false;
    }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (fromOverlay(event.target)) return;

    setMenu(null);

    const shortcutId = idForMouseEvent(event.nativeEvent);

    if (shortcutId) {
      event.preventDefault();
      event.stopPropagation();

      if (executeMouseShortcut(shortcutId, event)) {
        return;
      }
    }

    if (event.button !== 0) return;

    cancelGlide();
    event.currentTarget.setPointerCapture(event.pointerId);

    // Left button while Space is held, or with the Pan tool, pans
    if (spaceHeld.current || getCanvasTool(viewportId) === "pan") {
      lastPointer.current = { x: event.clientX, y: event.clientY };
      setGrabbing(true);
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const screen = {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    };
    const current = navRef.current;
    const world = screenToWorld(current.camera, screen);
    const activeTool = getCanvasTool(viewportId);
    if (activeTool === "brush") {
      const first = world;
      brushRef.current = { points: [first] };
      setLive([first]);
      return;
    }
    if (activeTool === "text") {
      void createText(world);
      return;
    }
    if (activeTool === "eraser") {
      eraseRef.current = new Set();
      eraseAt(world);
      return;
    }
    const spaceId = validPath(store, current.path).slice(-1)[0];
    const items = currentSpace(store, validPath(store, current.path)).items;
    const additive = event.ctrlKey || event.metaKey || event.shiftKey;
    const ids = selectedRef.current;

    const only =
      ids.length === 1 ? items.find((item) => item.id === ids[0]) : undefined;
    if (only) {
      const turn = only.rotation ?? 0;
      const middle = {
        x: only.home.x + only.home.width / 2,
        y: only.home.y + only.home.height / 2,
      };
      const reach = only.home.height / 2 + ROTATE_STEM_PX / current.camera.zoom;
      const radians = (turn * Math.PI) / 180;
      const knob = {
        x: middle.x + reach * Math.sin(radians),
        y: middle.y - reach * Math.cos(radians),
      };
      const radius = (ROTATE_KNOB_PX / 2 + 5) / current.camera.zoom;
      if (Math.hypot(world.x - knob.x, world.y - knob.y) <= radius) {
        rotateRef.current = { id: only.id, center: middle, degrees: turn };
        setRotPreview({ id: only.id, degrees: turn });
        return;
      }
    }
    const grabbed = only
      ? hitHandle(only.home, unturn(world, only), current.camera.zoom)
      : null;
    if (only && grabbed) {
      dragRef.current = {
        mode: "resize",
        handle: grabbed,
        start: world,
        origins: { [only.id]: only.home },
        rects: { [only.id]: only.home },
        fromSpace: spaceId,
        space: spaceId,
        carried: [],
        screen,
        suspended: false,
      };
      return;
    }

    const hit = hitItem(items, world);
    if (hit) {
      let next = ids;
      if (additive) {
        const members = withGroups(items, [hit.id]);
        next = ids.includes(hit.id)
          ? ids.filter((id) => !members.includes(id))
          : [...new Set([...ids, ...members])];
        select(next);
        if (!next.includes(hit.id)) return;
      } else if (!ids.includes(hit.id)) {
        next = withGroups(items, [hit.id]);
        select(next);
      }
      const origins: Record<string, Rect> = {};
      for (const item of items) {
        if (next.includes(item.id)) origins[item.id] = item.home;
      }
      dragRef.current = {
        mode: "move",
        start: world,
        origins,
        rects: origins,
        fromSpace: spaceId,
        space: spaceId,
        carried: items.filter((item) => next.includes(item.id)),
        screen,
        suspended: false,
      };
      if (event.altKey && !additive) {
        linkRef.current = true;
        setLinking(true);
        setCarry({
          items: items.filter((item) => next.includes(item.id)),
          from: spaceId,
        });
      }
      return;
    }

    if (!additive) select([]);
    marqueeRef.current = { start: screen, base: additive ? ids : [] };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = navRef.current;
    const bounds = event.currentTarget.getBoundingClientRect();
    const screen = {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    };
    cursor.space = Number(validPath(store, current.path).slice(-1)[0]);
    cursor.world = screenToWorld(current.camera, screen);

    const stroke = brushRef.current;
    if (stroke) {
      const at = screenToWorld(current.camera, screen);
      const last = stroke.points[stroke.points.length - 1];
      if (
        Math.hypot(at.x - last.x, at.y - last.y) * current.camera.zoom >=
        1.5
      ) {
        stroke.points.push(at);
        setLive([...stroke.points]);
      }
      return;
    }

    if (eraseRef.current) {
      eraseAt(screenToWorld(current.camera, screen));
      return;
    }

    const turning = rotateRef.current;
    if (turning) {
      const at = screenToWorld(current.camera, screen);
      let degrees =
        (Math.atan2(at.y - turning.center.y, at.x - turning.center.x) * 180) /
          Math.PI +
        90;
      const steps = useStepStore.getState();
      if (steps.snapRotate || event.shiftKey) {
        const grid = steps.rotate || ROTATE_SNAP;
        degrees = Math.round(degrees / grid) * grid;
      }
      degrees = ((degrees % 360) + 360) % 360;
      turning.degrees = degrees;
      setRotPreview({ id: turning.id, degrees });
      return;
    }

    const dragging = dragRef.current;
    if (dragging) {
      dragging.screen = screen;
      if (dragging.suspended) return;
      const world = screenToWorld(current.camera, screen);
      const dx = world.x - dragging.start.x;
      const dy = world.y - dragging.start.y;
      // A turned item is resized in its own frame, so the opposite edge stays put.
      // Free by default; Shift keeps the proportions.
      let turn = 0;
      if (dragging.mode === "resize") {
        const resized = currentSpace(
          store,
          validPath(store, current.path),
        ).items.find((item) => item.id in dragging.origins);
        turn = resized?.rotation ?? 0;
      }
      const rects: Record<string, Rect> = {};
      for (const [id, origin] of Object.entries(dragging.origins)) {
        if (dragging.mode === "move") {
          rects[id] = { ...origin, x: origin.x + dx, y: origin.y + dy };
        } else {
          rects[id] = resizeRect(
            origin,
            dragging.handle ?? "se",
            { x: dx, y: dy },
            turn,
            event.shiftKey,
            useStepStore.getState().snapScale
              ? useStepStore.getState().scale
              : 0,
            MIN_ITEM,
          );
        }
      }
      dragging.rects = rects;
      setDrag(rects);

      if (dragging.mode === "move") {
        // Hovering a space that is not being dragged opens it after a moment
        const items = currentSpace(store, validPath(store, current.path)).items;
        const over = hitItem(
          items.filter((item) => !(item.id in dragging.origins)),
          world,
        );
        const target = over && over.kind === "space" ? over : null;
        const id = target?.id ?? null;
        if (hoverRef.current.id !== id) {
          window.clearTimeout(hoverRef.current.timer);
          setHoverId(id);
          hoverRef.current = {
            id,
            timer: target
              ? window.setTimeout(() => carryInto(target), HOVER_ENTER_MS)
              : 0,
          };
        }
      }
      return;
    }

    const selecting = marqueeRef.current;
    if (selecting) {
      const box = rectFromPoints(selecting.start, screen);
      setMarquee(box);
      const worldBox = rectFromPoints(
        screenToWorld(current.camera, { x: box.x, y: box.y }),
        screenToWorld(current.camera, {
          x: box.x + box.width,
          y: box.y + box.height,
        }),
      );
      const items = currentSpace(store, validPath(store, current.path)).items;
      const hits = items
        .filter((item) => overlaps(item.home, worldBox))
        .map((item) => item.id);
      select(withGroups(items, [...new Set([...selecting.base, ...hits])]));
      return;
    }

    const last = lastPointer.current;
    if (!last) return;
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    lastPointer.current = { x: event.clientX, y: event.clientY };
    commit({ ...current, camera: pan(current.camera, dx, dy) });
  }

  function endPointer() {
    const erase = eraseRef.current;
    if (erase) {
      eraseRef.current = null;
      lastEraseRef.current = null;
      const ids = [...erase];
      if (ids.length === 0) {
        setErasing([]);
        useErasingStore.getState().set([]);
        return;
      }
      void useLibraryStore
        .getState()
        .deleteItems(ids.map(Number))
        .then(() => {
          setErasing([]);
          useErasingStore.getState().set([]);
          select(selectedRef.current.filter((id) => !erase.has(id)));
        });
      return;
    }
    setGrabbing(false);
    const stroke = brushRef.current;
    if (stroke) {
      brushRef.current = null;
      lastPointer.current = null;
      finishStroke(stroke.points);
      return;
    }
    const turning = rotateRef.current;
    if (turning) {
      rotateRef.current = null;
      lastPointer.current = null;
      void useLibraryStore
        .getState()
        .setRotation(Number(turning.id), turning.degrees)
        .then(() => setRotPreview(null));
      return;
    }
    lastPointer.current = null;
    marqueeRef.current = null;
    setMarquee(null);
    window.clearTimeout(hoverRef.current.timer);
    hoverRef.current = { id: null, timer: 0 };
    setHoverId(null);

    const linkMode = linkRef.current;
    linkRef.current = false;
    setLinking(false);

    const dragging = dragRef.current;
    dragRef.current = null;
    if (!dragging) return;
    if (dragging.suspended) {
      // Released while the view was still gliding in: nothing moves
      setDrag(null);
      setCarry(null);
      return;
    }

    const cross = dragging.space !== dragging.fromSpace;
    const changed = Object.entries(dragging.rects).filter(
      ([id, rect]) => cross || !sameRect(rect, dragging.origins[id]),
    );
    if (changed.length === 0) {
      setDrag(null);
      setCarry(null);
      return;
    }

    // Keep the temporary positions on screen until the library reports the edit
    const library = useLibraryStore.getState();
    if (linkMode) {
      void library
        .linkItems(
          changed.map(([id, rect]) => ({
            placement: Number(id),
            space: Number(dragging.space),
            rect,
          })),
        )
        .then((created) => {
          setDrag(null);
          setCarry(null);
          if (!cross && created.length > 0) select(created.map(String));
        });
      return;
    }
    const done = cross
      ? library.moveItems(
          changed.map(([id, rect]) => ({
            placement: Number(id),
            space: Number(dragging.space),
            rect,
          })),
        )
      : library.setRects(
          changed.map(([id, rect]) => ({ placement: Number(id), rect })),
        );
    void done.then(() => {
      setDrag(null);
      setCarry(null);
    });
  }

  function onDoubleClick(event: MouseEvent<HTMLDivElement>) {
    if (fromOverlay(event.target)) return;
    if (transitioningRef.current || dragRef.current) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const current = navRef.current;

    const world = screenToWorld(current.camera, {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    });

    const hit = hitItem(
      currentSpace(store, validPath(store, current.path)).items,
      world,
    );

    if (!hit) return;

    if (hit.kind === "text" && !isLinkPlacement(library, Number(hit.id))) {
      startTextEdit(hit.id, false);
    } else if (hit.kind === "space") {
      enterSpace(hit);
    }
  }

  function onContextMenu(event: MouseEvent<HTMLDivElement>) {
    event.preventDefault();
    if (fromOverlay(event.target)) return;
    cancelGlide();
    const bounds = event.currentTarget.getBoundingClientRect();
    const screen = {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    };
    const current = navRef.current;
    const world = screenToWorld(current.camera, screen);
    const items = currentSpace(store, validPath(store, current.path)).items;
    const target = hitItem(items, world);
    if (target && !selectedRef.current.includes(target.id)) {
      select(withGroups(items, [target.id]));
    }
    setMenu({ x: screen.x, y: screen.y, world, target });
  }

  // Only the current space is drawn: its own loose items and its child frames.
  // Its parent and siblings do not exist from in here.
  const path = validPath(store, nav.path);
  const space = currentSpace(store, path);
  const { camera } = nav;
  const zoomFloor = size.width > 0 ? zoomFloorFor(store, path, size) : 1;
  const rotOf = (item: SpaceItem) =>
    rotPreview?.id === item.id ? rotPreview.degrees : (item.rotation ?? 0);
  const shown =
    rotPreview || editing
      ? {
          ...space,
          items: space.items.map((item) => {
            let next = item;
            if (rotPreview && item.id === rotPreview.id) {
              next = { ...next, rotation: rotPreview.degrees };
            }
            if (editing && item.id === editing.id && next.kind === "text") {
              next = { ...next, text: { ...next.text, text: "" } };
            }
            return next;
          }),
        }
      : space;
  const linked = new Set(
    space.items
      .filter((item) => isLinkPlacement(library, Number(item.id)))
      .map((item) => item.id),
  );
  const gridOn = useGridSettings((state) => state.settings.showGrid);
  const gridLevel = useGridSettings((state) => state.settings.gridLevel);
  const steps = gridOn
    ? gridSteps(GRID_CELL * gridScale(gridLevel) * camera.zoom)
    : null;
  const rects = space.items.map((item) =>
    linking ? item.home : (drag?.[item.id] ?? item.home),
  );
  const groupRects = new Map<number, Rect[]>();
  space.items.forEach((item, i) => {
    if (item.group == null) return;
    const list = groupRects.get(item.group) ?? [];
    list.push(rects[i]);
    groupRects.set(item.group, list);
  });
  const selectedItems = space.items.filter((item) =>
    selected.includes(item.id),
  );
  const handleIndex =
    selectedItems.length === 1
      ? space.items.findIndex((item) => item.id === selectedItems[0].id)
      : -1;

  return (
    <div
      ref={ref}
      className={`relative h-full w-full touch-none overflow-hidden select-none ${
        grabbing
          ? "cursor-grabbing"
          : panMode || tool === "pan"
            ? "cursor-grab"
            : tool === "select"
              ? "cursor-default"
              : "cursor-crosshair"
      }`}
      style={{
        backgroundColor: canvasColor(space),
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onPointerLeave={() => {
        cursor.space = null;
        cursor.world = null;
      }}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
    >
      {steps && size.width > 0 && (
        <ScreenGrid
          steps={steps}
          camera={camera}
          size={size}
          color={gridColor(space)}
        />
      )}
      {size.width > 0 && (
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{
            transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`,
            filter: gliding && blur ? "blur(1.5px)" : undefined,
          }}
        >
          <ImageNamesContext.Provider value={showNames}>
            <SpaceItems
              space={shown}
              rects={rects}
              ctx={{ store, view: camera, viewport: size }}
              level={0}
            />
          </ImageNamesContext.Provider>
          {space.items.map((item, i) =>
            selected.includes(item.id) ? (
              <div
                key={item.id}
                className="pointer-events-none absolute"
                style={{
                  left: rects[i].x,
                  top: rects[i].y,
                  width: rects[i].width,
                  height: rects[i].height,
                  transform: rotOf(item)
                    ? `rotate(${rotOf(item)}deg)`
                    : undefined,
                  ...gradientBorder(2 / camera.zoom, flat),
                }}
              />
            ) : null,
          )}
          {space.items.map((item, i) =>
            linked.has(item.id) ? (
              <div
                key={`link-${item.id}`}
                className="pointer-events-none absolute"
                style={{
                  left: rects[i].x,
                  top: rects[i].y,
                  width: rects[i].width,
                  height: rects[i].height,
                  transform: rotOf(item)
                    ? `rotate(${rotOf(item)}deg)`
                    : undefined,
                }}
              >
                <DashedRect
                  width={rects[i].width}
                  height={rects[i].height}
                  color={LINK_COLOR}
                  pad={2 / camera.zoom}
                />
                <div
                  className="absolute flex items-center whitespace-nowrap text-white"
                  style={{
                    left: 0,
                    top: `calc(100% + ${4 / camera.zoom}px)`,
                    height: 16 / camera.zoom,
                    padding: `0 ${5 / camera.zoom}px`,
                    borderRadius: 8 / camera.zoom,
                    backgroundColor: LINK_COLOR,
                    fontSize: 10 / camera.zoom,
                    gap: 3 / camera.zoom,
                  }}
                >
                  <Link2
                    style={{
                      width: 10 / camera.zoom,
                      height: 10 / camera.zoom,
                    }}
                  />
                  Linked
                </div>
              </div>
            ) : null,
          )}
          {[...groupRects]
            .filter(([, list]) => list.length > 1)
            .map(([group, list]) => {
              const box = unionRect(list);
              const pad = 6 / camera.zoom;
              return (
                <div
                  key={`group-${group}`}
                  className="pointer-events-none absolute"
                  style={{
                    left: box.x - pad,
                    top: box.y - pad,
                    width: box.width + 2 * pad,
                    height: box.height + 2 * pad,
                    opacity: 0.7,
                  }}
                >
                  <DashedRect
                    width={box.width + 2 * pad}
                    height={box.height + 2 * pad}
                    color={GROUP_COLOR}
                    radius={4 / camera.zoom}
                  />
                </div>
              );
            })}
          {hoverId &&
            (() => {
              const i = space.items.findIndex((item) => item.id === hoverId);
              if (i === -1) return null;
              return (
                <div
                  className="pointer-events-none absolute"
                  style={{
                    left: rects[i].x,
                    top: rects[i].y,
                    width: rects[i].width,
                    height: rects[i].height,
                    boxShadow: `inset 0 0 0 ${3 / camera.zoom}px ${SELECT_COLOR}`,
                    backgroundColor: "hsl(215 90% 55% / 0.12)",
                  }}
                />
              );
            })()}
          {space.items.map((item, i) =>
            erasing.includes(item.id) && item.kind === "drawing" ? (
              <DrawingHighlight
                key={`erase-${item.id}`}
                rect={rects[i]}
                data={item.drawing}
                rotation={rotOf(item)}
                zoom={camera.zoom}
              />
            ) : erasing.includes(item.id) ? (
              <div
                key={`erase-${item.id}`}
                className="pointer-events-none absolute"
                style={{
                  left: rects[i].x,
                  top: rects[i].y,
                  width: rects[i].width,
                  height: rects[i].height,
                  backgroundColor: "hsl(0 80% 55% / 0.35)",
                  boxShadow: `0 0 0 ${1.5 / camera.zoom}px hsl(0 80% 55%)`,
                }}
              />
            ) : null,
          )}
          {carry && (
            <>
              <SpaceItems
                space={{ ...store.spaces[carry.from], items: carry.items }}
                rects={carry.items.map((item) => drag?.[item.id] ?? item.home)}
                ctx={{ store, view: camera, viewport: size }}
                level={0}
              />
              {carry.items.map((item) => {
                const r = drag?.[item.id] ?? item.home;
                return (
                  <div
                    key={`carry-${item.id}`}
                    className="pointer-events-none absolute"
                    style={{
                      left: r.x,
                      top: r.y,
                      width: r.width,
                      height: r.height,
                      ...gradientBorder(2 / camera.zoom, flat),
                    }}
                  />
                );
              })}
            </>
          )}
          {live && (
            <svg
              className="pointer-events-none absolute top-0 left-0 overflow-visible"
              width={1}
              height={1}
            >
              <path
                d={strokePath(live.flatMap((point) => [point.x, point.y]))}
                fill="none"
                stroke={colors.stroke(brush.color)}
                strokeWidth={brush.size / camera.zoom}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
          {handleIndex !== -1 &&
            (() => {
              const r = rects[handleIndex];
              const z = camera.zoom;
              const stem = ROTATE_STEM_PX / z;
              const knob = ROTATE_KNOB_PX / z;
              return (
                <div
                  className="pointer-events-none absolute"
                  style={{
                    left: r.x,
                    top: r.y,
                    width: r.width,
                    height: r.height,
                    transform: `rotate(${rotOf(selectedItems[0])}deg)`,
                    transformOrigin: "center",
                  }}
                >
                  <div
                    className="absolute"
                    style={{
                      left: "50%",
                      bottom: "100%",
                      width: 2,
                      height: ROTATE_STEM_PX,
                      marginLeft: -1,
                      transformOrigin: "50% 100%",
                      transform: `scale(${1 / z})`,
                      backgroundColor: SELECT_COLOR,
                    }}
                  />
                  <div
                    className="absolute rounded-full bg-white"
                    style={{
                      left: "50%",
                      bottom: "100%",
                      width: ROTATE_KNOB_PX,
                      height: ROTATE_KNOB_PX,
                      marginLeft: -ROTATE_KNOB_PX / 2,
                      transformOrigin: "50% 100%",
                      transform: `translateY(${-(stem - knob / 2)}px) scale(${1 / z})`,
                      boxSizing: "border-box",
                      boxShadow: `inset 0 0 0 ${2 / z}px ${SELECT_COLOR}`,
                    }}
                  />
                  {visibleHandles(
                    { x: 0, y: 0, width: r.width, height: r.height },
                    z,
                  ).map((id) => {
                    const p = handlePoint(
                      { x: 0, y: 0, width: r.width, height: r.height },
                      id,
                    );
                    return (
                      <div
                        key={id}
                        className="absolute"
                        style={{
                          left: p.x,
                          top: p.y,
                          width: HANDLE_PX,
                          height: HANDLE_PX,
                          transform: `translate(-50%, -50%) scale(${1 / z})`,
                          backgroundColor: SELECT_COLOR,
                        }}
                      />
                    );
                  })}
                </div>
              );
            })()}
        </div>
      )}

      {marquee && (
        <div
          className="pointer-events-none absolute border border-blue-500 bg-blue-500/10"
          style={{
            left: marquee.x,
            top: marquee.y,
            width: marquee.width,
            height: marquee.height,
          }}
        />
      )}

      {tool === "eraser" && <EraserCursor />}

      <RadialMenu viewportId={viewportId} />

      <ZoomPanel
        percent={Math.max(0, (camera.zoom / zoomFloor - 1) * 100)}
        pressure={pressureShown}
        unlockKey={unlockKeyName(unlockKey)}
        inSpace={path.length > 1}
        info={`zoom ${camera.zoom.toPrecision(4)} · path ${path.join("/")}`}
        onZoomIn={() => zoomBy(ZOOM_STEP)}
        onZoomOut={() => zoomBy(1 / ZOOM_STEP)}
        onFit={fitView}
        onSetPercent={setZoomPercent}
      />

      {menu && (
        <CanvasContextMenu
          menu={menu}
          store={store}
          camera={camera}
          viewport={size}
          selectedItems={selectedItems}
          onClose={() => setMenu(null)}
          path={path}
          onNewSpace={createSpaceAt}
          onNewText={(at) => void createText(at)}
          onRename={startRename}
          onImportFiles={(screen) => void images.pickFilesAt(screen)}
          onImportFolder={(screen) => void images.pickFolderAt(screen)}
          onImportUrl={(screen) => images.askUrl(screen)}
        />
      )}

      {editing &&
        (() => {
          const item = space.items.find((entry) => entry.id === editing.id);
          if (!item || item.kind !== "text") return null;
          return (
            <div data-overlay className="contents">
              <TextEditor
                key={editing.id}
                item={item}
                camera={camera}
                fresh={editing.fresh}
                onClose={() => setEditing(null)}
              />
            </div>
          );
        })()}

      {renaming && (
        <div data-overlay className="contents">
          <RenameInput
            renaming={renaming}
            onChange={setRenaming}
            onClose={() => setRenaming(null)}
          />
        </div>
      )}
    </div>
  );
}
