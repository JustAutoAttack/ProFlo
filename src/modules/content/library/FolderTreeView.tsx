import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderRoot,
} from "lucide-react";
import { childFolders, type FolderTree } from "@/domain/content/folders";
import { FOLDER_DRAG } from "@/engine/viewport/import/contentDrag";
import NameInput from "./NameInput";

/** Where a folder is shown. A new name is typed where the action began. */
export type Place = "tree" | "grid";

export type FolderHandlers = {
  open: (id: string | null) => void;
  over: (event: React.DragEvent, key: string) => void;
  drop: (event: React.DragEvent, folder: string | null) => void;
  menu: (
    at: { x: number; y: number },
    folder: string | null,
    place: Place,
  ) => void;
  rename: (id: string, name: string | null) => void;
};

export const DROP_LOOK = "ring-primary bg-primary/15 ring-2 ring-inset";

/** Props shared by everything that stands for a folder: tree rows, tiles and breadcrumbs. */
export function folderProps(
  id: string | null,
  place: Place,
  handlers: FolderHandlers,
) {
  return {
    draggable: id !== null,
    onDragStart: (event: React.DragEvent) => {
      if (id === null) return;
      event.dataTransfer.setData(FOLDER_DRAG, id);
      event.dataTransfer.effectAllowed = "copyMove";
    },
    onDragOver: (event: React.DragEvent) =>
      handlers.over(event, `${place}:${id ?? ""}`),
    onDrop: (event: React.DragEvent) => handlers.drop(event, id),
    onContextMenu: (event: React.MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      handlers.menu({ x: event.clientX, y: event.clientY }, id, place);
    },
  };
}

export default function FolderTreeView({
  tree,
  current,
  renaming,
  over,
  collapsed,
  onToggle,
  handlers,
}: {
  tree: FolderTree;
  current: string | null;
  renaming: string | null;
  /** The key of the drop target under the pointer. */
  over: string | null;
  collapsed: ReadonlySet<string>;
  onToggle: (id: string) => void;
  handlers: FolderHandlers;
}) {
  function row(id: string | null, name: string, depth: number) {
    const Icon =
      id === null ? FolderRoot : id === current ? FolderOpen : Folder;
    const children = childFolders(tree, id);
    const closed = id !== null && collapsed.has(id);
    const Chevron = closed ? ChevronRight : ChevronDown;
    return (
      <div key={id ?? "top"}>
        <div
          {...folderProps(id, "tree", handlers)}
          className={`flex items-center gap-1 rounded py-0.5 pr-1 text-xs ${
            over === `tree:${id ?? ""}`
              ? DROP_LOOK
              : id === current
                ? "bg-accent"
                : "hover:bg-accent/50"
          }`}
          style={{ paddingLeft: 2 + depth * 12 }}
        >
          {id !== null && children.length > 0 ? (
            <button
              type="button"
              aria-expanded={!closed}
              aria-label={`${closed ? "Expand" : "Collapse"} ${name}`}
              onClick={() => onToggle(id)}
            >
              <Chevron aria-hidden className="size-3.5" />
            </button>
          ) : (
            <span className="size-3.5 shrink-0" />
          )}
          <Icon aria-hidden className="size-3.5 shrink-0" />
          {id !== null && renaming === id ? (
            <NameInput
              name={name}
              onDone={(next) => handlers.rename(id, next)}
            />
          ) : (
            <button
              type="button"
              aria-current={id === current}
              className="min-w-0 flex-1 truncate text-left"
              onClick={() => handlers.open(id)}
              onDoubleClick={() => id !== null && onToggle(id)}
            >
              {name}
            </button>
          )}
        </div>
        {!closed &&
          children.map((child) => row(child.id, child.name, depth + 1))}
      </div>
    );
  }
  return <nav aria-label="Content folders">{row(null, "Content", 0)}</nav>;
}
