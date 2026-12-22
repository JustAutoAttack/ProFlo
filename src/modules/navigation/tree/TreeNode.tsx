import {
  ArrowDownToLine,
  Box,
  ChevronRight,
  Folder,
  Group,
  Image as ImageIcon,
  Link as LinkIcon,
  Pencil,
  Type as TypeIcon,
} from "lucide-react";
import {
  appearancesOf,
  isLinkPlacement,
  placementsIn,
  type Id,
  type LibraryState,
} from "@/domain/library/library";
import { useNavigationStore } from "@/stores/canvas/navigation";
import { beginDragWatch, holds, useTreeDragStore } from "./dragFeedback";
import { useFiltered } from "@/stores/library/filter";
import { useSelectionStore } from "@/stores/canvas/selection";
import { EMPTY_PATH, useCanvasStore } from "@/stores/canvas/canvas";
import { TreeRenameInput } from "./TreeRenameInput";
import type { TreeControls } from "./types";

type NodeProps = {
  library: LibraryState;
  placementId: Id;
  depth: number;
  path: Id[];
  expanded: Set<Id>;
  toggle: (id: Id) => void;
  ctl: TreeControls;
};

/** The row last clicked without Shift, where a Shift-click range starts. */
let rangeAnchor: string | null = null;

function selectRow(event: React.MouseEvent<HTMLElement>, id: string) {
  const store = useSelectionStore.getState();
  const additive = event.ctrlKey || event.metaKey;
  if (event.shiftKey && rangeAnchor !== null) {
    // Visible rows are in DOM order, so the range is a slice of them
    const root = event.currentTarget.closest("[data-tree-root]");
    const rows = Array.from(
      root?.querySelectorAll<HTMLElement>("[data-placement]") ?? [],
    ).map((row) => row.dataset.placement as string);
    const from = rows.indexOf(rangeAnchor);
    const to = rows.indexOf(id);
    if (from !== -1 && to !== -1) {
      const range = rows.slice(Math.min(from, to), Math.max(from, to) + 1);
      store.setSelected(
        additive ? [...new Set([...store.selected, ...range])] : range,
      );
      return;
    }
  }
  rangeAnchor = id;
  if (additive) {
    store.setSelected(
      store.selected.includes(id)
        ? store.selected.filter((other) => other !== id)
        : [...store.selected, id],
    );
  } else {
    store.setSelected([id]);
  }
}

export function TreeNode({
  library,
  placementId,
  depth,
  path,
  expanded,
  toggle,
  ctl,
}: NodeProps) {
  const selected = useSelectionStore((state) =>
    state.selected.includes(String(placementId)),
  );
  // Another member of a group that has something selected in it
  const groupmate = useSelectionStore((state) => {
    const group = library.placements[placementId]?.group;
    if (group == null || state.selected.includes(String(placementId))) {
      return false;
    }
    return state.selected.some(
      (id) => library.placements[Number(id)]?.group === group,
    );
  });
  const drag = useTreeDragStore((state) => (state.active ? state : null));
  // On the path of the canvas that was used last: the branch being viewed
  const objectId = library.placements[placementId]?.object;
  const onBranch = useCanvasStore(
    (state) =>
      objectId !== undefined &&
      (state.paths[state.active] ?? EMPTY_PATH).includes(objectId),
  );
  // Faint when the search and filter bar has flagged it
  const filtered = useFiltered()?.has(placementId) ?? false;
  const placement = library.placements[placementId];
  const object = placement && library.objects[placement.object];
  if (!placement || !object) return null;

  const isSpace = object.kind === "space";
  const copies = appearancesOf(library, object.id).length;
  const linked = isLinkPlacement(library, placementId);
  // Guards against loops once links exist
  const looped = path.includes(object.id);
  const hidden = object.kind === "space" && Boolean(object.hideInTree);
  const children =
    isSpace && !looped && !hidden ? placementsIn(library, object.id) : [];
  const open = expanded.has(placementId);
  const over = isSpace && ctl.dropTarget === object.id;
  const dragging = drag?.placements.includes(placementId) ?? false;
  // A space accepts the drop unless it is one of the dragged items or inside one
  const canDrop =
    drag !== null &&
    isSpace &&
    !drag.objects.some((dragged) => holds(library, dragged, object.id));

  return (
    <>
      <div
        data-drop-space={isSpace ? object.id : undefined}
        data-placement={placementId}
        className={`flex min-w-0 scroll-mt-12 cursor-default items-center gap-1 overflow-hidden rounded py-0.5 pr-1 text-sm select-none ${
          over && canDrop
            ? "bg-primary/20 ring-primary ring-2 ring-inset"
            : over
              ? "ring-primary ring-2 ring-inset"
              : selected
                ? "bg-accent text-accent-foreground"
                : groupmate
                  ? "bg-accent/40 ring-primary/40 ring-1 ring-inset"
                  : "hover:bg-accent/50"
        }${dragging ? " opacity-50" : filtered ? " opacity-35" : ""}${
          canDrop && !over
            ? " outline-primary/60 -outline-offset-1 outline outline-1 outline-dashed"
            : ""
        }`}
        style={{ paddingLeft: depth * 12 + 4 }}
        onPointerDown={(event) => {
          beginDragWatch(event, placementId, library);
          ctl.startDrag(event, placementId);
        }}
        onClick={(event) => {
          if (ctl.consumeDrag()) return;
          selectRow(event, String(placementId));
        }}
        onDoubleClick={() => useNavigationStore.getState().goTo(placementId)}
        onContextMenu={(event) => ctl.openMenu(event, placementId)}
      >
        <button
          type="button"
          className={`flex size-4 shrink-0 items-center justify-center ${
            children.length === 0 ? "invisible" : ""
          }`}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            toggle(placementId);
          }}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          <ChevronRight
            className={`size-3 transition-transform ${open ? "rotate-90" : ""}`}
          />
        </button>
        {isSpace && object.project ? (
          <Folder className="text-muted-foreground size-3.5 shrink-0" />
        ) : isSpace ? (
          <Box className="text-muted-foreground size-3.5 shrink-0" />
        ) : object.kind === "text" ? (
          <TypeIcon className="text-muted-foreground size-3.5 shrink-0" />
        ) : object.kind === "drawing" ? (
          <Pencil className="text-muted-foreground size-3.5 shrink-0" />
        ) : (
          <ImageIcon className="text-muted-foreground size-3.5 shrink-0" />
        )}
        {ctl.renaming === object.id ? (
          <TreeRenameInput
            title={object.title}
            onDone={(title) => ctl.finishRename(object.id, title)}
          />
        ) : (
          <span
            className={`min-w-0 flex-1 truncate ${linked ? "italic" : ""}${
              onBranch ? " font-medium text-[color:var(--branch)]" : ""
            }`}
          >
            {object.title}
          </span>
        )}
        {over && canDrop && (
          <ArrowDownToLine className="text-primary ml-auto size-3.5 shrink-0" />
        )}
        {copies > 1 && (
          <span
            className="ml-auto shrink-0"
            title={
              linked
                ? "A link to an item placed elsewhere. Its original is listed in the details."
                : `Also linked in ${copies - 1} other place${copies === 2 ? "" : "s"}`
            }
          >
            <LinkIcon
              className={`size-3 ${linked ? "text-purple-500" : "text-muted-foreground"}`}
            />
          </span>
        )}
        {placement.group != null && (
          <Group
            className={`text-muted-foreground size-3 shrink-0 ${copies > 1 ? "" : "ml-auto"}`}
          />
        )}
      </div>
      {open &&
        children.map((child) => (
          <TreeNode
            key={child.id}
            library={library}
            placementId={child.id}
            depth={depth + 1}
            path={[...path, object.id]}
            expanded={expanded}
            toggle={toggle}
            ctl={ctl}
          />
        ))}
    </>
  );
}
