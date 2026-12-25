import {
  canRemoveFromSpace,
  isOneGroup,
} from "@/modules/organization/spaces/spaceRules";
import {
  appearancesOf,
  isLinkPlacement,
  placementsIn,
} from "@/domain/library/library";
import type { formatCombo, ShortcutId } from "@/domain/shortcuts/registry";
import type { SpaceItem } from "@/domain/canvas/space";
import type { ContextMenuProps } from "@/engine/viewport/slots";

type Library = Parameters<typeof canRemoveFromSpace>[0];

/** What the menu offers for this selection, and for the object that was clicked. */
export function describeMenu(
  library: Library,
  canPaste: boolean,
  target: SpaceItem | null,
  selectedItems: SpaceItem[],
  path: string[],
) {
  const linkedTarget = target
    ? isLinkPlacement(library, Number(target.id))
    : false;
  const selected = selectedItems.map((item) => Number(item.id));

  // Actions apply to the selection if you clicked inside it, otherwise to what you clicked
  const targetId = target ? Number(target.id) : null;
  const doomed =
    targetId !== null && !selected.includes(targetId) ? [targetId] : selected;
  const multi = doomed.length > 1;
  const hasTarget = doomed.length > 0;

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
  const openable = multi ? null : targetSpace;
  // A link shows its original's picture, so it is replaced from the original
  const replaceable =
    !multi && !linkedTarget && target?.kind === "image"
      ? library.placements[Number(target.id)]?.object
      : undefined;
  const projectable =
    !multi &&
    !linkedTarget &&
    exportObject?.kind === "space" &&
    !exportObject.project &&
    appearancesOf(library, exportObject.id).length <= 1;

  return {
    target,
    linkedTarget,
    selected,
    doomed,
    multi,
    hasTarget,
    targetSpace,
    canRename,
    grouped,
    canGroup,
    piled,
    single,
    canConvert,
    contentsOut,
    pathIds,
    canRemove,
    exportObject,
    exportable,
    openable,
    replaceable,
    projectable,
    showAdd: !multi,
    showEdit: canRename || hasTarget || canPaste,
    showArrange: selected.length > 0,
    showSpaces: Boolean(
      openable ||
      canConvert ||
      contentsOut ||
      canRemove ||
      linkedTarget ||
      exportable,
    ),
  };
}

export type MenuModel = ReturnType<typeof describeMenu>;

/** Everything a section needs: the viewport's props, the model, and the menu's helpers. */
export type MenuContext = {
  props: ContextMenuProps;
  model: MenuModel;
  canPaste: boolean;
  shortcut: (id: ShortcutId) => ReturnType<typeof formatCombo>;
  /** Closes the menu, then runs the action. */
  run: (action: () => void) => () => void;
  /** Like run, but first selects what was clicked if it is outside the selection. */
  withTarget: (action: () => void) => () => void;
};
