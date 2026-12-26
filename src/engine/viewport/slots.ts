import type { Id } from "@/domain/library/library";
import type { ComponentType } from "react";
import type { Camera, Point } from "@/engine/camera/camera";
import type { Size } from "@/engine/camera/rebase";
import type { SpaceItem, SpaceStore } from "@/domain/canvas/space";
import type { Menu } from "./interactionTypes";

/** What the viewport hands to the context menu that a feature supplies. */
export type ContextMenuProps = {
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
  onNewComment: (at: Point) => void;
  onRename: (object: Id, title: string, x: number, y: number) => void;
  onImportFiles: (screen: Point) => void;
  onImportFolder: (screen: Point) => void;
  onImportUrl: (screen: Point) => void;
  onImportDocuments?: (screen: Point) => void;
};

/** UI a host mounts inside the viewport. The engine renders it without knowing what it is. */
export type ViewportSlots = {
  ContextMenu?: ComponentType<ContextMenuProps>;
};
