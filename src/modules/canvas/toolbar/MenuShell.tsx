import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";

/** Remembered while the app runs, so the menu stays as you left it. */
const menuCollapsed = { brush: false, eraser: false };

/** A tool menu that sits beside the tool list and can always be collapsed. */
export default function MenuShell({
  kind,
  title,
  summary,
  children,
}: {
  kind: "brush" | "eraser";
  title: string;
  summary: React.ReactNode;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(menuCollapsed[kind]);
  const toggle = () => {
    menuCollapsed[kind] = !collapsed;
    setCollapsed(!collapsed);
  };
  return (
    <div className="bg-popover text-popover-foreground pointer-events-auto w-56 rounded-md border p-3 text-xs shadow-md">
      <button
        type="button"
        aria-expanded={!collapsed}
        aria-label={`${collapsed ? "Expand" : "Collapse"} ${title.toLowerCase()} menu`}
        className="flex w-full items-center gap-1.5 text-left font-medium"
        onClick={toggle}
      >
        {collapsed ? (
          <ChevronRight className="size-3.5" />
        ) : (
          <ChevronDown className="size-3.5" />
        )}
        <span className="flex-1">{title}</span>
        {summary}
      </button>
      {!collapsed && <div className="mt-3 flex flex-col gap-3">{children}</div>}
    </div>
  );
}
