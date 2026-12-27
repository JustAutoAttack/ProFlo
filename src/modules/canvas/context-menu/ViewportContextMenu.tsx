import { Fragment, useLayoutEffect, useRef, type ReactNode } from "react";
import { MenuSeparator } from "@/components/MenuSeparator";
import { formatCombo, type ShortcutId } from "@/domain/shortcuts/registry";
import { useClipboardStore } from "@/stores/canvas/clipboard";
import { useLibraryStore } from "@/stores/library/library";
import { useSelectionStore } from "@/stores/canvas/selection";
import { useShortcutStore } from "@/stores/ui/shortcuts";
import type { ContextMenuProps } from "@/engine/viewport/slots";
import { useAreaStore } from "@/stores/canvas/area";
import { inArea } from "../area/areaActions";
import { AreaSection } from "./sections/AreaSection";
import { AddSection } from "./sections/AddSection";
import { ArrangeSection } from "./sections/ArrangeSection";
import { EditSection } from "./sections/EditSection";
import { describeMenu, type MenuContext } from "./menuModel";
import { SpacesSection } from "./sections/SpacesSection";

export function ViewportContextMenu(props: ContextMenuProps) {
  const { menu, viewport, selectedItems, path, onClose } = props;
  const library = useLibraryStore((state) => state.library);
  const bindings = useShortcutStore((state) => state.bindings);
  const shortcut = (id: ShortcutId) => formatCombo(bindings[id]);
  const element = useRef<HTMLDivElement>(null);

  // Keep the whole menu on screen: shift it up or left. Scroll only if it is still too tall,
  // because a scrolling box would clip the flyouts.
  useLayoutEffect(() => {
    const node = element.current;
    if (!node) return;
    const at = menu.at ?? menu;
    node.style.overflowY = "visible";
    node.style.overflowY =
      node.scrollHeight > node.clientHeight + 1 ? "auto" : "visible";
    const width = node.offsetWidth;
    const height = node.offsetHeight;
    node.style.left = `${Math.max(4, Math.min(at.x, viewport.width - width - 4))}px`;
    node.style.top = `${Math.max(4, Math.min(at.y, viewport.height - height - 4))}px`;
  });
  const canPaste = useClipboardStore((state) => state.mode !== null);
  const dragged = useAreaStore((state) => state.area);
  // Only where the menu was opened inside the box, on the canvas it was dragged on
  const area =
    dragged &&
    dragged.canvasId === props.canvasId &&
    dragged.space === path[path.length - 1] &&
    inArea(dragged, menu.world)
      ? dragged
      : null;

  const model = describeMenu(
    library,
    canPaste,
    menu.target,
    selectedItems,
    path,
  );
  const run = (action: () => void) => () => {
    onClose();
    action();
  };
  const withTarget = (action: () => void) =>
    run(() => {
      if (model.doomed !== model.selected) {
        useSelectionStore.getState().setSelected(model.doomed.map(String));
      }
      action();
    });

  const c: MenuContext = { props, model, canPaste, shortcut, run, withTarget };

  const sections: ReactNode[] = [];
  if (area) sections.push(<AreaSection key="area" c={c} area={area} />);
  if (model.showAdd) sections.push(<AddSection key="add" c={c} />);
  if (model.showEdit) sections.push(<EditSection key="edit" c={c} />);
  if (model.showArrange) sections.push(<ArrangeSection key="arrange" c={c} />);
  if (model.showSpaces) sections.push(<SpacesSection key="spaces" c={c} />);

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
