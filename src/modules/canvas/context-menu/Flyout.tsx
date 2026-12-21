import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

/** A row that opens a second menu beside it, on the right or, near the edge, on the left. */
export function Flyout({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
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
