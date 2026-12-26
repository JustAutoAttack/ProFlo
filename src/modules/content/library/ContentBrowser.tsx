import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Folder,
  FolderInput,
  FolderPlus,
  FolderSearch,
  Import,
  PanelBottom,
  PanelRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ImageAsset } from "@/domain/canvas/space";
import { CONTENT_TYPES, type ContentType } from "@/domain/content/contentTypes";
import {
  childFolders,
  createFolder,
  deleteFolder,
  folderOf,
  folderPath,
  moveFolder,
  moveItems,
  renameFolder,
} from "@/domain/content/folders";
import {
  CONTENT_DRAG,
  FOLDER_DRAG,
} from "@/engine/viewport/import/contentDrag";
import { droppedFolders } from "@/engine/viewport/import/droppedFolders";
import { useAssetStore } from "@/stores/library/assets";
import { useContentFolderStore } from "@/stores/library/contentFolders";
import { TILE_SIZE, useContentViewStore } from "@/stores/library/contentView";
import { pushEvent } from "@/stores/ui/feed";
import * as actions from "./contentActions";
import ContentDetails from "./ContentDetails";
import ContentTile from "./ContentTile";
import ContextMenu, { type Menu, type MenuEntry } from "./ContextMenu";
import {
  CONTENT_FILTERS,
  filterContent,
  isSearching,
  type ContentFilter,
} from "./filterContent";
import FolderTreeView, {
  DROP_LOOK,
  folderProps,
  type FolderHandlers,
  type Place,
} from "./FolderTreeView";
import NameInput from "./NameInput";

/**
 * Everything imported into the library, in virtual folders. The open folder and the
 * selection belong to this panel; the folders themselves are shared by every panel.
 */
export default function ContentBrowser({
  details,
}: {
  /** What else to show about the selected item. */
  details?: (asset: ImageAsset) => ReactNode;
}) {
  const assets = useAssetStore((state) => state.assets);
  const tree = useContentFolderStore((state) => state.tree);
  const ready = useContentFolderStore((state) => state.ready);
  const change = useContentFolderStore((state) => state.change);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ContentFilter>("all");
  const [type, setType] = useState<ContentType | "all">("all");
  const [opened, setOpened] = useState<string | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const [renaming, setRenaming] = useState<{
    id: string;
    place: Place;
  } | null>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [over, setOver] = useState<string | null>(null);
  const [wide, setWide] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const look = useContentViewStore();
  const inGrid = renaming?.place === "grid" ? renaming.id : null;
  const [menu, setMenu] = useState<Menu | null>(null);
  const [importing, setImporting] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setMenu(null), []);

  // Opening the panel also checks on the live files
  useEffect(() => {
    void useContentFolderStore.getState().load();
    void useContentViewStore.getState().load();
    void useAssetStore
      .getState()
      .load()
      .catch((error) => pushEvent(String(error), "error"));
  }, []);

  // The details pane sits beside the grid when there is room, and under it otherwise
  useEffect(() => {
    const node = root.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) =>
      setWide(entry.contentRect.width >= 672),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // A drag can end in another panel, so the highlight is cleared from the window too
  useEffect(() => {
    const clear = () => setOver(null);
    window.addEventListener("dragend", clear, true);
    window.addEventListener("drop", clear, true);
    return () => {
      window.removeEventListener("dragend", clear, true);
      window.removeEventListener("drop", clear, true);
    };
  }, []);

  // Holding a drag over a closed folder in the tree opens it
  useEffect(() => {
    if (!over?.startsWith("tree:")) return;
    const id = over.slice(5);
    const timer = window.setTimeout(
      () =>
        setCollapsed(
          (now) => new Set([...now].filter((entry) => entry !== id)),
        ),
      600,
    );
    return () => window.clearTimeout(timer);
  }, [over]);

  // Another panel may have deleted the folder this one had open
  const folder = tree.folders.some((f) => f.id === opened) ? opened : null;
  const view = { query, filter, type, folder };
  const all = useMemo(() => Object.values(assets), [assets]);
  const shown = filterContent(all, tree, view);
  const missing = all.filter((a) => a.missing).map((a) => a.id);
  const folders = isSearching(view) ? [] : childFolders(tree, folder);
  // Only what can be seen counts as selected, so nothing hidden is ever removed
  const chosen = shown.filter((asset) => selection.includes(asset.id));
  const chosenIds = chosen.map((asset) => asset.id);

  /** Opens the tree down to this folder. */
  function reveal(id: string | null) {
    const path = new Set(folderPath(tree, id).map((entry) => entry.id));
    setCollapsed((now) => new Set([...now].filter((e) => !path.has(e))));
  }

  function toggle(id: string) {
    setCollapsed((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  function openFolder(id: string | null) {
    reveal(id);
    setOpened(id);
    setSelection([]);
  }

  function select(id: string, keys: { toggle: boolean; range: boolean }) {
    // macOS does not focus a clicked button, and the panel's keys need focus here
    grid.current?.focus({ preventScroll: true });
    const anchor = shown.findIndex((a) => a.id === selection[0]);
    if (keys.range && anchor >= 0) {
      const to = shown.findIndex((a) => a.id === id);
      const range = shown
        .slice(Math.min(anchor, to), Math.max(anchor, to) + 1)
        .map((a) => a.id);
      setSelection([
        selection[0],
        ...range.filter((entry) => entry !== selection[0]),
      ]);
    } else if (keys.toggle) {
      setSelection(
        selection.includes(id)
          ? selection.filter((entry) => entry !== id)
          : [...selection, id],
      );
    } else {
      setSelection([id]);
    }
  }

  /** From the tree the open folder stays put. Elsewhere the parent is opened to show it. */
  function addFolder(parent: string | null, place: Place) {
    const id = crypto.randomUUID();
    change((current) => createFolder(current, parent, id));
    if (place === "tree") {
      reveal(parent);
    } else {
      // The new folder has to be visible to be named
      setQuery("");
      setFilter("all");
      setType("all");
      openFolder(parent);
    }
    setRenaming({ id, place });
  }

  /** What can be done with these items. */
  function actionsFor(items: ImageAsset[]): MenuEntry[] {
    const ids = items.map((asset) => asset.id);
    const [one] = items;
    const entries: MenuEntry[] = [];
    if (items.length === 1) {
      entries.push({
        label: "Rename",
        run: () => setRenaming({ id: one.id, place: "grid" }),
      });
      if (one.live) {
        entries.push(
          {
            label: "Make a clone",
            disabled: one.missing,
            run: () =>
              void actions.clone(one.id).then((id) => {
                if (id) setSelection([id]);
              }),
          },
          {
            label: "Convert to clone",
            disabled: one.missing,
            run: () =>
              actions.askConvert(one.id, one.name, (id) => setSelection([id])),
          },
          { label: "Relink…", run: () => void actions.relink(one.id) },
        );
      }
    }
    const lost = items.filter((asset) => asset.missing);
    if (lost.length > 0) {
      entries.push({
        label:
          lost.length === 1
            ? "Find in folder…"
            : `Find ${lost.length} missing in folder…`,
        run: () => void actions.findMissing(lost.map((asset) => asset.id)),
      });
    }
    if (ids.some((id) => folderOf(tree, id) !== null)) {
      entries.push({
        label: "Move to top level",
        run: () => change((current) => moveItems(current, ids, null)),
      });
    }
    entries.push("separator", {
      label: "Remove",
      run: () => actions.askRemove(ids),
    });
    return entries;
  }

  /** The content, folder or files a drag carries, if this panel takes it. */
  function carried(event: React.DragEvent) {
    const { types } = event.dataTransfer;
    if (types.includes(CONTENT_DRAG) || types.includes(FOLDER_DRAG)) {
      return "move";
    }
    return types.includes("Files") ? "copy" : null;
  }

  function dragOver(event: React.DragEvent, key: string) {
    const effect = carried(event);
    if (!effect) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = effect;
    setOver(key);
  }

  function drop(event: React.DragEvent, target: string | null) {
    if (!carried(event)) return;
    event.preventDefault();
    event.stopPropagation();
    setOver(null);
    const items = event.dataTransfer.getData(CONTENT_DRAG);
    const moved = event.dataTransfer.getData(FOLDER_DRAG);
    if (items) {
      change((current) => moveItems(current, items.split("\n"), target));
    } else if (moved) {
      change((current) => moveFolder(current, moved, target));
    } else {
      const dropped = droppedFolders(event.dataTransfer);
      void actions.importDropped(
        target,
        dropped?.files ?? Array.from(event.dataTransfer.files),
        dropped?.folders ?? [],
      );
    }
  }

  /**
   * The grid's background stands for the open folder. While searching, only files from
   * outside can land there, so a move never pulls matches out of their subfolders.
   */
  const takesBackground = (event: React.DragEvent) =>
    !isSearching(view) || carried(event) === "copy";

  const handlers: FolderHandlers = {
    open: openFolder,
    over: dragOver,
    drop,
    rename: (id, name) => {
      setRenaming(null);
      if (name) change((current) => renameFolder(current, id, name));
    },
    menu: (at, id, place) =>
      setMenu({
        ...at,
        entries: [
          {
            label: "New folder",
            disabled: !ready,
            run: () => addFolder(id, place),
          },
          ...(id === null
            ? []
            : ([
                { label: "Rename", run: () => setRenaming({ id, place }) },
                "separator",
                {
                  // Its contents move up a level, so there is nothing to confirm
                  label: "Delete folder",
                  run: () => change((current) => deleteFolder(current, id)),
                },
              ] satisfies MenuEntry[])),
        ],
      }),
  };

  const overName = () => {
    const [place, id] = (over ?? "").split(":");
    const target = place === "background" ? folder : id || null;
    return tree.folders.find((f) => f.id === target)?.name ?? "Content";
  };

  function startResize(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function resize(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const box = root.current!.getBoundingClientRect();
    const clamp = (size: number, room: number) =>
      Math.round(Math.max(80, Math.min(size, room * 0.7)));
    look.change(
      wide
        ? { detailsWidth: clamp(box.right - event.clientX, box.width) }
        : { detailsHeight: clamp(box.bottom - event.clientY, box.height) },
    );
  }

  const Toggle = wide ? PanelRight : PanelBottom;

  function onKeyDown(event: React.KeyboardEvent) {
    const command = event.ctrlKey || event.metaKey;
    if (event.key === "Delete" || event.key === "Backspace") {
      actions.askRemove(chosenIds);
    } else if (event.key === "F2" && chosenIds.length === 1) {
      setRenaming({ id: chosenIds[0], place: "grid" });
    } else if (event.key === "Escape") {
      setSelection([]);
    } else if (command && event.key.toLowerCase() === "a") {
      setSelection(shown.map((asset) => asset.id));
    } else {
      return;
    }
    // Otherwise the canvas would act on the same key
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div
      ref={root}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
          setOver(null);
        }
      }}
      // Anything not on a target takes the highlight away
      onDragOver={() => setOver(null)}
      className="bg-sidebar text-sidebar-foreground @container flex h-full min-h-0 flex-col text-sm"
      onKeyDown={onKeyDown}
    >
      <div className="flex flex-wrap items-center gap-2 border-b p-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={importing || !ready}
          onClick={() => {
            setImporting(true);
            void actions.importInto(folder).finally(() => setImporting(false));
          }}
        >
          <Import className="size-3.5" />
          Import…
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!ready}
          onClick={() => addFolder(folder, "grid")}
        >
          <FolderPlus className="size-3.5" />
          New folder
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!ready}
          onClick={() => void actions.importFolderInto(folder)}
        >
          <FolderInput className="size-3.5" />
          Import folder…
        </Button>
        {missing.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void actions.findMissing(missing)}
          >
            <FolderSearch className="size-3.5" />
            Find {missing.length} missing…
          </Button>
        )}
        <input
          type="search"
          value={query}
          placeholder="Search content"
          aria-label="Search content"
          className="bg-background h-7 min-w-32 flex-1 rounded border px-2 text-xs"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => event.stopPropagation()}
        />
        <select
          value={type}
          aria-label="Content type"
          className="bg-background h-7 rounded border px-1 text-xs"
          onChange={(event) =>
            setType(event.target.value as ContentType | "all")
          }
        >
          <option value="all">All types</option>
          {CONTENT_TYPES.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.label}
            </option>
          ))}
        </select>
        <div role="group" aria-label="Show" className="flex gap-0.5">
          {CONTENT_FILTERS.map((entry) => (
            <Button
              key={entry.id}
              type="button"
              variant={filter === entry.id ? "secondary" : "ghost"}
              size="sm"
              aria-pressed={filter === entry.id}
              onClick={() => setFilter(entry.id)}
            >
              {entry.label}
            </Button>
          ))}
        </div>
        <input
          type="range"
          min={TILE_SIZE.min}
          max={TILE_SIZE.max}
          step={8}
          value={look.tileSize}
          aria-label="Icon size"
          title="Icon size"
          className="accent-primary w-24"
          onChange={(event) => {
            look.change({ tileSize: Number(event.target.value) });
            look.save();
          }}
          onKeyDown={(event) => event.stopPropagation()}
        />
        <Button
          type="button"
          variant={look.detailsHidden ? "ghost" : "secondary"}
          size="sm"
          aria-pressed={!look.detailsHidden}
          aria-label="Show details"
          title={look.detailsHidden ? "Show details" : "Hide details"}
          onClick={() => {
            look.change({ detailsHidden: !look.detailsHidden });
            look.save();
          }}
        >
          <Toggle className="size-3.5" />
        </Button>
      </div>
      <div
        className={`relative flex min-h-0 flex-1 ${wide ? "flex-row" : "flex-col"}`}
      >
        <div className="flex min-h-0 min-w-0 flex-1">
          <div
            className="hidden w-44 shrink-0 overflow-auto border-r p-1 @md:block"
            onContextMenu={(event) => {
              event.preventDefault();
              handlers.menu(
                { x: event.clientX, y: event.clientY },
                null,
                "tree",
              );
            }}
          >
            <FolderTreeView
              tree={tree}
              current={folder}
              renaming={renaming?.place === "tree" ? renaming.id : null}
              over={over}
              collapsed={collapsed}
              onToggle={toggle}
              handlers={handlers}
            />
          </div>
          <div className="relative flex min-w-0 flex-1 flex-col">
            <nav
              aria-label="Open folder"
              className="flex flex-wrap items-center gap-1 px-2 pt-1 text-xs"
            >
              {[{ id: null, name: "Content" }, ...folderPath(tree, folder)].map(
                (step, i) => (
                  <span key={step.id ?? "top"} className="flex gap-1">
                    {i > 0 && <span aria-hidden>/</span>}
                    <button
                      type="button"
                      className={`rounded px-1 hover:underline ${
                        over === `tree:${step.id ?? ""}` ? DROP_LOOK : ""
                      }`}
                      {...folderProps(step.id, "tree", handlers)}
                      onClick={() => openFolder(step.id)}
                    >
                      {step.name}
                    </button>
                  </span>
                ),
              )}
            </nav>
            <div
              ref={grid}
              tabIndex={-1}
              className={`min-h-0 flex-1 overflow-y-auto p-2 outline-none ${
                over === "background:" ? DROP_LOOK : ""
              }`}
              onDragOver={(event) => {
                if (takesBackground(event)) dragOver(event, "background:");
              }}
              onDrop={(event) => {
                if (takesBackground(event)) drop(event, folder);
              }}
              onClick={(event) => {
                if (event.target === event.currentTarget) setSelection([]);
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                handlers.menu(
                  { x: event.clientX, y: event.clientY },
                  folder,
                  "grid",
                );
              }}
            >
              {shown.length === 0 && folders.length === 0 && (
                <p className="text-muted-foreground">
                  {isSearching(view)
                    ? "Nothing matches."
                    : all.length === 0
                      ? "No content yet. Import images to see them here."
                      : "This folder is empty. Import into it, or drag items here."}
                </p>
              )}
              <div
                className="grid items-start gap-1"
                style={{
                  gridTemplateColumns: `repeat(auto-fill,minmax(${look.tileSize}px,1fr))`,
                }}
              >
                {folders.map((child) => (
                  <div
                    key={child.id}
                    {...folderProps(child.id, "grid", handlers)}
                    className={`flex min-w-0 flex-col items-center gap-1 rounded-md border-2 border-transparent p-1 ${
                      over === `grid:${child.id}`
                        ? DROP_LOOK
                        : "hover:bg-accent/50"
                    }`}
                  >
                    <button
                      type="button"
                      aria-label={`Open ${child.name}`}
                      title="Open folder"
                      className="flex aspect-square w-full items-center justify-center"
                      onClick={() => openFolder(child.id)}
                    >
                      <Folder aria-hidden className="size-1/2" />
                    </button>
                    {inGrid === child.id ? (
                      <NameInput
                        name={child.name}
                        onDone={(name) => handlers.rename(child.id, name)}
                      />
                    ) : (
                      <span className="w-full truncate text-center text-xs">
                        {child.name}
                      </span>
                    )}
                  </div>
                ))}
                {shown.map((asset) => (
                  <ContentTile
                    key={asset.id}
                    asset={asset}
                    selected={chosenIds.includes(asset.id)}
                    renaming={inGrid === asset.id}
                    size={look.tileSize}
                    onSelect={(keys) => select(asset.id, keys)}
                    onDragIds={() => {
                      if (chosenIds.includes(asset.id)) return chosenIds;
                      setSelection([asset.id]);
                      return [asset.id];
                    }}
                    onMenu={(at) => {
                      const items = chosenIds.includes(asset.id)
                        ? chosen
                        : [asset];
                      setSelection(items.map((item) => item.id));
                      setMenu({ ...at, entries: actionsFor(items) });
                    }}
                    onRename={(name) => {
                      setRenaming(null);
                      if (name) void actions.rename(asset.id, name);
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
        {over && (
          <p
            role="status"
            className="bg-primary text-primary-foreground pointer-events-none absolute bottom-2 left-1/2 z-10 -translate-x-1/2 rounded px-2 py-1 text-xs whitespace-nowrap"
          >
            Drop into “{overName()}”
          </p>
        )}
        {!look.detailsHidden && (
          <>
            <div
              role="separator"
              aria-label="Resize details"
              aria-orientation={wide ? "vertical" : "horizontal"}
              className={`bg-border hover:bg-primary shrink-0 touch-none ${
                wide ? "w-1 cursor-col-resize" : "h-1 cursor-row-resize"
              }`}
              onPointerDown={startResize}
              onPointerMove={resize}
              onPointerUp={look.save}
            />
            <ContentDetails
              chosen={chosen}
              actions={actionsFor(chosen)}
              details={details}
              style={
                wide
                  ? { width: look.detailsWidth }
                  : { height: look.detailsHeight }
              }
            />
          </>
        )}
      </div>
      {menu && <ContextMenu menu={menu} onClose={closeMenu} />}
    </div>
  );
}
