import { useEffect, useMemo, useRef, useState } from "react";
import { Folder as Home } from "lucide-react";
import { ROOT_ID, type Id } from "@/domain/library/library";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { useLibraryStore } from "@/stores/library/library";
import { useNavigationStore } from "@/stores/canvas/navigation";
import { useSelectionStore } from "@/stores/canvas/selection";
import { NO_ROWS, useTreeStore } from "@/modules/navigation/tree/tree";
import { layersIn, searchRows } from "./layers";
import {
  dropRows,
  expandToSelection,
  goHome,
  isInside,
  newSpaceRect,
  type Drop,
} from "./treeActions";
import { TreeMenu } from "./TreeMenu";
import { TreeNode } from "./TreeNode";
import { useTreeLibrary } from "./useTreeLibrary";
import type { MenuState, TreeControls } from "./types";

export default function TreePanel({
  panelId = "library",
}: {
  panelId?: string;
}) {
  const library = useTreeLibrary();
  const root = useDashboardStore((state) => state.project) ?? ROOT_ID;
  const selected = useSelectionStore((state) => state.selected);
  const atHome = useNavigationStore((state) => state.path.length < 2);
  const expanded = useTreeStore((state) => state.sets[panelId] ?? NO_ROWS);
  const toggleIn = useTreeStore((state) => state.toggleIn);
  const toggle = (id: number) => toggleIn(panelId, id);
  const [dropTarget, setDropTarget] = useState<Id | null>(null);
  const [renaming, setRenaming] = useState<Id | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const justDragged = useRef(false);
  const [dropLine, setDropLine] = useState<TreeControls["dropLine"]>(null);
  const [query, setQuery] = useState("");
  const tags = useLibraryStore((state) => state.tags);
  const searching = query.trim() !== "";
  const found = useMemo(
    () => (searching ? searchRows(library, tags, query) : null),
    [searching, library, tags, query],
  );
  const rows = layersIn(library, root).filter(
    (placement) => !found || found.has(placement.id),
  );

  function clearSearch() {
    setQuery("");
    // Keep what was picked from the results in view
    if (useSelectionStore.getState().selected.length > 0) expandToSelection();
  }

  // Close the menu on any outside press or Escape
  const menuOpen = menu !== null;
  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(event: globalThis.PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenu(null);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenu(null);
    }
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const ctl: TreeControls = {
    dropTarget,
    dropLine,
    found,
    renaming,
    consumeDrag: () => {
      const was = justDragged.current;
      justDragged.current = false;
      return was;
    },
    startDrag: (event, placementId) => {
      if (event.button !== 0) return;
      const startX = event.clientX;
      const startY = event.clientY;
      const chosen = useSelectionStore.getState().selected.map(Number);
      const ids = chosen.includes(placementId) ? chosen : [placementId];
      let dragging = false;
      let target: Drop | null = null;

      // The middle of a space's row drops into it; the edges drop beside the row
      function targetAt(e: globalThis.PointerEvent): Drop | null {
        const element = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest<HTMLElement>("[data-drop-space], [data-placement]");
        if (!element) return null;
        const current = useLibraryStore.getState().library;
        const fits = (space: Id) =>
          !ids.some((id) => {
            const placement = current.placements[id];
            return placement && isInside(current, placement.object, space);
          });
        const into =
          element.dataset.dropSpace === undefined
            ? null
            : Number(element.dataset.dropSpace);
        const beside = Number(element.dataset.placement);
        const row = current.placements[beside];
        if (!row) return into !== null && fits(into) ? { into } : null;

        const box = element.getBoundingClientRect();
        const at = (e.clientY - box.top) / box.height;
        const edge = into === null ? 0.5 : 0.25;
        // Under an open space's row is its first child, so that edge means "into"
        const below = at >= 1 - edge && element.dataset.open === undefined;
        const side = at < edge ? "above" : below ? "below" : null;
        if (side === null) {
          return into !== null && fits(into) ? { into } : null;
        }
        return !ids.includes(beside) && fits(row.space)
          ? { beside, side }
          : null;
      }

      function onMove(e: globalThis.PointerEvent) {
        if (
          !dragging &&
          Math.hypot(e.clientX - startX, e.clientY - startY) < 5
        ) {
          return;
        }
        dragging = true;
        target = targetAt(e);
        setDropTarget(target && "into" in target ? target.into : null);
        setDropLine(target && "beside" in target ? target : null);
      }

      function onUp() {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        if (!dragging) return;
        justDragged.current = true;
        window.setTimeout(() => (justDragged.current = false), 0);
        setDropTarget(null);
        setDropLine(null);
        if (target !== null) {
          dropRows(useLibraryStore.getState().library, target, ids);
        }
      }

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    openMenu: (event, placementId) => {
      event.preventDefault();
      event.stopPropagation();
      if (
        placementId !== null &&
        !useSelectionStore.getState().selected.includes(String(placementId))
      ) {
        useSelectionStore.getState().setSelected([String(placementId)]);
      }
      setMenu({ x: event.clientX, y: event.clientY, placement: placementId });
    },
    finishRename: (object, title) => {
      setRenaming(null);
      const trimmed = title?.trim();
      if (trimmed) void useLibraryStore.getState().rename(object, trimmed);
    },
  };

  // The menu may copy or place things, so it needs current positions
  const target =
    menu?.placement != null
      ? useLibraryStore.getState().library.placements[menu.placement]
      : null;
  const targetObject = target ? library.objects[target.object] : null;
  // perf: avoid Number()-mapping the whole selection twice
  const selectedPlacements = selected.map(Number);
  let anyGrouped = false;
  for (const id of selectedPlacements) {
    if (library.placements[id]?.group != null) {
      anyGrouped = true;
      break;
    }
  }

  function createSpace() {
    // Inside the right-clicked space, beside the right-clicked item, or in Home
    const parent =
      targetObject?.kind === "space"
        ? targetObject.id
        : target
          ? target.space
          : root;
    if (target && targetObject?.kind === "space") {
      useTreeStore.getState().expandIn(panelId, [target.id]);
    }
    void useLibraryStore
      .getState()
      .createSpace(
        parent,
        "New space",
        newSpaceRect(useLibraryStore.getState().library, parent),
      );
  }

  const homeTitle = library.objects[root]?.title ?? "Home";

  return (
    <div
      data-tree-root
      className="min-h-full"
      onContextMenu={(event) => ctl.openMenu(event, null)}
    >
      <input
        type="search"
        value={query}
        placeholder="Search layers"
        aria-label="Search layers"
        className="bg-background focus-visible:ring-ring mb-2 w-full rounded border px-2 py-1 text-sm outline-none focus-visible:ring-1"
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Escape") clearSearch();
        }}
      />
      <div
        data-drop-space={root}
        role="button"
        tabIndex={0}
        title="Go to Home"
        className={`mb-1 flex cursor-default items-center gap-1 rounded px-1 py-0.5 text-sm select-none ${
          dropTarget === root
            ? "ring-primary ring-2 ring-inset"
            : atHome && selected.length === 0
              ? "bg-accent text-accent-foreground"
              : "hover:bg-accent/50"
        }`}
        onClick={() => goHome(root)}
        onKeyDown={(event) => {
          if (event.key === "Enter") goHome(root);
        }}
      >
        <Home className="text-muted-foreground size-3.5 shrink-0" />
        <span className="truncate">{homeTitle}</span>
      </div>
      {rows.map((placement) => (
        <TreeNode
          key={placement.id}
          library={library}
          placementId={placement.id}
          depth={0}
          path={[root]}
          expanded={expanded}
          toggle={toggle}
          ctl={ctl}
        />
      ))}

      {found && rows.length === 0 && (
        <p className="text-muted-foreground px-1 py-1 text-xs">
          No layers match. Press Escape to clear the search.
        </p>
      )}

      {menu && (
        <TreeMenu
          menu={menu}
          menuRef={menuRef}
          target={target}
          targetObject={targetObject}
          selectedPlacements={selectedPlacements}
          anyGrouped={anyGrouped}
          setMenu={setMenu}
          setRenaming={setRenaming}
          createSpace={createSpace}
        />
      )}
    </div>
  );
}
