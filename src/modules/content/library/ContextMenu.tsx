import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { MenuItem } from "@/components/MenuItem";
import { MenuSeparator } from "@/components/MenuSeparator";

export type MenuEntry =
  | { label: string; disabled?: boolean; run: () => void }
  | "separator";

export type Menu = { x: number; y: number; entries: MenuEntry[] };

export default function ContextMenu({
  menu,
  onClose,
}: {
  menu: Menu;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // Kept inside the window
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const { width, height } = node.getBoundingClientRect();
    node.style.left = `${Math.max(4, Math.min(menu.x, window.innerWidth - width - 4))}px`;
    node.style.top = `${Math.max(4, Math.min(menu.y, window.innerHeight - height - 4))}px`;
  }, [menu]);

  useEffect(() => {
    const outside = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onClose();
    };
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", escape, true);
    window.addEventListener("blur", onClose);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={ref}
      className="bg-popover text-popover-foreground fixed z-50 min-w-44 rounded-md border p-1 text-sm shadow-md"
      onContextMenu={(event) => event.preventDefault()}
    >
      {menu.entries.map((entry, i) =>
        entry === "separator" ? (
          <MenuSeparator key={i} />
        ) : (
          <MenuItem
            key={entry.label}
            label={entry.label}
            disabled={entry.disabled}
            onClick={() => {
              onClose();
              entry.run();
            }}
          />
        ),
      )}
    </div>,
    document.body,
  );
}
