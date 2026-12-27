import {
  ArrowDownToLine,
  Box,
  ChevronRight,
  FileText,
  Folder,
  Group,
  Image as ImageIcon,
  Link as LinkIcon,
  MessageCircle,
  Pencil,
  Shapes,
  Type as TypeIcon,
} from "lucide-react";
import {
  appearancesOf,
  isLinkPlacement,
  type Id,
  type LibraryState,
} from "@/domain/library/library";
import { useNavigationStore } from "@/stores/canvas/navigation";
import { beginDragWatch, holds, useTreeDragStore } from "./dragFeedback";
import { useFiltered } from "@/stores/library/filter";
import { useSelectionStore, useSelectedIdSet } from "@/stores/canvas/selection";
import { EMPTY_PATH, useCanvasStore } from "@/stores/canvas/canvas";
import { layersIn } from "./layers";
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

const copyCountCache = new WeakMap<LibraryState, Map<Id, number>>();
function appearanceCount(library: LibraryState, objectId: Id): number {
  let map = copyCountCache.get(library);
  if (!map) {
    map = new Map();
    copyCountCache.set(library, map);
  }
  let count = map.get(objectId);
  if (count === undefined) {
    count = appearancesOf(library, objectId).length;
    map.set(objectId, count);
  }
  return count;
}

// perf: cache per-selection group membership so each tree node does not
// re-scan the whole selection. WeakMap keyed on the Set instance.
const groupMembershipCache = new WeakMap<Set<string>, Map<Id, number>>();
function hasGroupmateSelected(
  selectedSet: Set<string>,
  library: LibraryState,
  group: Id,
): boolean {
  let counts = groupMembershipCache.get(selectedSet);
  if (!counts) {
    counts = new Map();
    for (const id of selectedSet) {
      const g = library.placements[id]?.group;
      if (g != null) counts.set(g, (counts.get(g) ?? 0) + 1);
    }
    groupMembershipCache.set(selectedSet, counts);
  }
  return (counts.get(group) ?? 0) > 0;
}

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
  // perf: one memoized Set for the whole tree instead of an O(selection)
  // scan per node per selection change.
  const selectedSet = useSelectedIdSet(
    useSelectionStore((state) => state.selected),
  );
  const selected = selectedSet.has(String(placementId));
  // Another member of a group that has something selected in it
  const placementGroup = library.placements[placementId]?.group;
  const groupmate =
    placementGroup != null && !selected
      ? hasGroupmateSelected(selectedSet, library, placementGroup)
      : false;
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
  // perf: appearancesOf walks all placements; cache the count per library
  const copies = appearanceCount(library, object.id);
  const linked = isLinkPlacement(library, placementId);
  // Guards against loops once links exist
  const looped = path.includes(object.id);
  const hidden = object.kind === "space" && Boolean(object.hideInTree);
  const inside =
    isSpace && !looped && !hidden ? layersIn(library, object.id) : [];
  const children = ctl.found
    ? inside.filter((child) => ctl.found?.has(child.id))
    : inside;
  const open = ctl.found ? true : expanded.has(placementId);
  const line = ctl.dropLine?.beside === placementId ? ctl.dropLine.side : null;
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
        data-open={open && children.length > 0 ? true : undefined}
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
        }${
          line === "above"
            ? " shadow-[inset_0_2px_0_0_var(--primary)]"
            : line === "below"
              ? " shadow-[inset_0_-2px_0_0_var(--primary)]"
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
        ) : object.kind === "comment" ? (
          <MessageCircle className="text-muted-foreground size-3.5 shrink-0" />
        ) : object.kind === "shape" ? (
          <Shapes className="text-muted-foreground size-3.5 shrink-0" />
        ) : object.kind === "drawing" ? (
          <Pencil className="text-muted-foreground size-3.5 shrink-0" />
        ) : object.kind === "document" ? (
          <FileText className="text-muted-foreground size-3.5 shrink-0" />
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
