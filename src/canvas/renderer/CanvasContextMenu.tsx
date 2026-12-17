import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ChevronRight } from "lucide-react";
import { MenuItem } from "../../components/MenuItem";
import { MenuSeparator } from "../../components/MenuSeparator";
import {
  canRemoveFromSpace,
  copySelection,
  cutSelection,
  duplicateSelection,
  duplicateSelectionAsLink,
  goToOriginal,
  isOneGroup,
  moveContentsOut,
  pasteAsLink,
  pasteClipboard,
  removeFromSpace,
  requestDelete,
} from "../../features/organize/actions";
import { openInNewViewport } from "../../features/panels/openViewport";
import { askExportProject } from "../../features/projects/projectFiles";
import {
  formatCombo,
  type ShortcutId,
} from "../../features/shortcuts/registry";
import { useShortcutStore } from "../../features/shortcuts/store";
import { isLinkPlacement, placementsIn } from "../../model/library";
import type { SpaceItem, SpaceStore } from "../../model/space";
import { useClipboardStore } from "../../stores/clipboard";
import { useLibraryStore } from "../../stores/library";
import { useSelectionStore } from "../../stores/selection";
import type { Camera, Point } from "../camera/camera";
import type { Size } from "../camera/rebase";
import type { Menu } from "../interaction/items";

type Props = {
  menu: Menu;
  store: SpaceStore;
  camera: Camera;
  viewport: Size;
  selectedItems: SpaceItem[];
  /** The canvas's chain of space ids, outermost first. */
  path: string[];
  onClose: () => void;
  onNewSpace: (at: Point) => void;
  onNewText: (at: Point) => void;
  onRename: (object: number, title: string, x: number, y: number) => void;
  onImportFiles: (screen: Point) => void;
  onImportFolder: (screen: Point) => void;
  onImportUrl: (screen: Point) => void;
};

function Heading({ children }: { children: ReactNode }) {
  return (
    <div className="text-muted-foreground px-2 pt-1 pb-0.5 text-[11px]">
      {children}
    </div>
  );
}

/** A row that opens a second menu beside it, on the right or, near the edge, on the left. */
function Flyout({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const wrap = wrapper.current;
    const node = panel.current;
    if (!wrap || !node) return;
    const menuElement = wrap.closest("[data-overlay]") as HTMLElement | null;
    const parent = menuElement?.offsetParent as HTMLElement | null;
    const area = parent
      ? parent.getBoundingClientRect()
      : new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    const at = wrap.getBoundingClientRect();
    const width = node.offsetWidth;
    const height = node.offsetHeight;
    const flip = at.right - 2 + width > area.right - 4;
    node.style.left = flip ? `${-width + 2}px` : `${at.width - 2}px`;
    const over = at.top + height - (area.bottom - 4);
    node.style.top = `${over > 0 ? -over : 0}px`;
  });

  return (
    <div
      ref={wrapper}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        className={`hover:bg-accent flex w-full items-center justify-between gap-6 rounded px-2 py-1 text-left ${
          open ? "bg-accent" : ""
        }`}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{label}</span>
        <ChevronRight className="text-muted-foreground size-3.5" />
      </button>
      {open && (
        <div
          ref={panel}
          className="bg-popover text-popover-foreground absolute top-0 left-full z-20 min-w-44 rounded-md border p-1 text-sm shadow-md"
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function CanvasContextMenu({
  menu,
  store,
  camera,
  viewport,
  selectedItems,
  path,
  onClose,
  onNewSpace,
  onNewText,
  onRename,
  onImportFiles,
  onImportFolder,
  onImportUrl,
}: Props) {
  const library = useLibraryStore((state) => state.library);
  const bindings = useShortcutStore((state) => state.bindings);
  const key = (id: ShortcutId) => formatCombo(bindings[id]);
  const element = useRef<HTMLDivElement>(null);

  // Keep the whole menu on screen: shift it up or left. Scroll only if it is still too tall,
  // because a scrolling box would clip the flyouts.
  useLayoutEffect(() => {
    const node = element.current;
    if (!node) return;
    node.style.overflowY = "visible";
    node.style.overflowY =
      node.scrollHeight > node.clientHeight + 1 ? "auto" : "visible";
    const width = node.offsetWidth;
    const height = node.offsetHeight;
    node.style.left = `${Math.max(4, Math.min(menu.x, viewport.width - width - 4))}px`;
    node.style.top = `${Math.max(4, Math.min(menu.y, viewport.height - height - 4))}px`;
  });
  const canPaste = useClipboardStore((state) => state.mode !== null);
  const { target } = menu;
  const linkedTarget = target
    ? isLinkPlacement(library, Number(target.id))
    : false;
  const selected = selectedItems.map((item) => Number(item.id));
  const run = (action: () => void) => () => {
    onClose();
    action();
  };

  // Actions apply to the selection if you clicked inside it, otherwise to what you clicked
  const targetId = target ? Number(target.id) : null;
  const doomed =
    targetId !== null && !selected.includes(targetId) ? [targetId] : selected;
  const multi = doomed.length > 1;
  const hasTarget = doomed.length > 0;

  const withTarget = (action: () => void) =>
    run(() => {
      if (doomed !== selected) {
        useSelectionStore.getState().setSelected(doomed.map(String));
      }
      action();
    });

  const targetSpace = target?.kind === "space" ? target : null;
  const holdsItems =
    targetSpace !== null &&
    placementsIn(library, Number(targetSpace.spaceId)).length > 0;

  // Only the choices that apply to this selection are shown
  const canRename = targetSpace !== null && !linkedTarget && !multi;
  const grouped = isOneGroup(selectedItems.map((item) => item.group));
  const canGroup = selectedItems.length >= 2 && !grouped;
  const piled = selected.some((id) => library.placements[id]?.pile);
  const single = selectedItems.length === 1 ? selectedItems[0] : null;
  const canConvert = selected.length > 0 && single?.kind !== "space";
  const contentsOut =
    doomed.length === 1 && targetSpace !== null && holdsItems && !linkedTarget;
  const pathIds = path.map(Number);
  // Every object can leave its space, unless it sits in the root space
  const canRemove = canRemoveFromSpace(library, selected, pathIds);
  // Only a project can be exported, one at a time
  const exportObject =
    !multi && targetSpace !== null
      ? library.objects[Number(targetSpace.spaceId)]
      : undefined;
  const exportable =
    exportObject?.kind === "space" && Boolean(exportObject.project);

  const sections: ReactNode[] = [];

  if (!multi) {
    sections.push(
      <Fragment key="add">
        <Heading>Add</Heading>
        <Flyout label="New">
          <MenuItem
            label="Space"
            shortcut={key("organize.newSpace")}
            onClick={run(() => onNewSpace(menu.world))}
          />
          <MenuItem
            label="Text"
            shortcut={key("tool.text")}
            onClick={run(() => onNewText(menu.world))}
          />
        </Flyout>
        <Flyout label="Import images from">
          <MenuItem
            label="File(s)…"
            onClick={run(() => onImportFiles({ x: menu.x, y: menu.y }))}
          />
          <MenuItem
            label="Folder…"
            onClick={run(() => onImportFolder({ x: menu.x, y: menu.y }))}
          />
          <MenuItem
            label="URL(s)…"
            onClick={run(() => onImportUrl({ x: menu.x, y: menu.y }))}
          />
        </Flyout>
      </Fragment>,
    );
  }

  if (canRename || hasTarget || canPaste) {
    sections.push(
      <Fragment key="edit">
        <Heading>Edit</Heading>
        {canRename && (
          <MenuItem
            label="Rename"
            shortcut={key("organize.rename")}
            onClick={() => {
              if (!target || target.kind !== "space") return;
              onRename(
                Number(target.spaceId),
                store.spaces[target.spaceId].title,
                camera.x + target.home.x * camera.zoom,
                camera.y + target.home.y * camera.zoom,
              );
            }}
          />
        )}
        {hasTarget && (
          <>
            <MenuItem
              label="Copy"
              shortcut={key("clip.copy")}
              onClick={withTarget(copySelection)}
            />
            <MenuItem
              label="Cut"
              shortcut={key("clip.cut")}
              onClick={withTarget(cutSelection)}
            />
          </>
        )}
        {canPaste && (
          <>
            <MenuItem
              label="Paste"
              shortcut={key("clip.paste")}
              onClick={run(() => void pasteClipboard(undefined, menu.world))}
            />
            <MenuItem
              label="Paste as link"
              shortcut={key("clip.pasteLink")}
              onClick={run(() => void pasteAsLink(undefined, menu.world))}
            />
          </>
        )}
        {hasTarget && (
          <>
            <MenuItem
              label="Duplicate"
              shortcut={key("clip.duplicate")}
              onClick={withTarget(() => void duplicateSelection())}
            />
            <MenuItem
              label="Duplicate as link"
              shortcut={key("clip.duplicateLink")}
              onClick={withTarget(() => void duplicateSelectionAsLink())}
            />
            <MenuItem
              label={
                doomed.length > 1 ? `Delete ${doomed.length} items` : "Delete"
              }
              shortcut={key("organize.delete")}
              onClick={run(() => requestDelete(doomed))}
            />
          </>
        )}
      </Fragment>,
    );
  }

  if (selected.length > 0) {
    sections.push(
      <Fragment key="arrange">
        <Heading>Arrange</Heading>
        <MenuItem
          label="Bring to front"
          shortcut={key("arrange.front")}
          onClick={run(
            () => void useLibraryStore.getState().restack(selected, true),
          )}
        />
        <MenuItem
          label="Send to back"
          shortcut={key("arrange.back")}
          onClick={run(
            () => void useLibraryStore.getState().restack(selected, false),
          )}
        />
        {canGroup && (
          <MenuItem
            label="Group"
            shortcut={key("organize.group")}
            onClick={run(() => void useLibraryStore.getState().group(selected))}
          />
        )}
        {grouped && (
          <MenuItem
            label={piled ? "Unstack" : "Ungroup"}
            shortcut={key("organize.group")}
            onClick={run(
              () => void useLibraryStore.getState().ungroup(selected),
            )}
          />
        )}
      </Fragment>,
    );
  }

  const openable = multi ? null : targetSpace;

  if (
    openable ||
    canConvert ||
    contentsOut ||
    canRemove ||
    linkedTarget ||
    exportable
  ) {
    sections.push(
      <Fragment key="spaces">
        <Heading>Spaces</Heading>
        {openable && (
          <MenuItem
            label="Open in new viewport"
            onClick={run(() =>
              openInNewViewport([...pathIds, Number(openable.spaceId)]),
            )}
          />
        )}
        {canRemove && (
          <MenuItem
            label="Remove from space"
            onClick={run(() => void removeFromSpace(selected, pathIds))}
          />
        )}
        {contentsOut && (
          <MenuItem
            label="Move contents out"
            onClick={run(() => {
              if (target) moveContentsOut(Number(target.id));
            })}
          />
        )}
        {canConvert && (
          <MenuItem
            label="Convert to space"
            shortcut={key("organize.newSpaceFrom")}
            onClick={run(() => {
              if (single?.kind === "image") {
                void useLibraryStore
                  .getState()
                  .convertToSpace(Number(single.id));
              } else {
                void useLibraryStore
                  .getState()
                  .moveToNewSpace(selected, "New space");
              }
            })}
          />
        )}
        {exportable && exportObject && (
          <MenuItem
            label="Export project…"
            onClick={run(
              () => void askExportProject(exportObject.id, exportObject.title),
            )}
          />
        )}
        {linkedTarget && (
          <MenuItem
            label="Go to original"
            onClick={run(() => {
              if (target) goToOriginal(Number(target.id));
            })}
          />
        )}
      </Fragment>,
    );
  }

  return (
    <div
      ref={element}
      data-overlay
      className="bg-popover text-popover-foreground absolute z-10 min-w-52 rounded-md border p-1 text-sm shadow-md"
      style={{ maxHeight: Math.max(120, viewport.height - 8) }}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {sections.map((section, i) => (
        <Fragment key={i}>
          {i > 0 && <MenuSeparator />}
          {section}
        </Fragment>
      ))}
    </div>
  );
}
