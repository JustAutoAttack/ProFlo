import { useEffect, useRef, useState } from "react";
import { FolderPlus, Plug, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { PANELS } from "./panelDefs";

const ITEM =
  "hover:bg-accent flex w-full items-center gap-2 rounded px-2 py-1.5 text-left disabled:opacity-50 disabled:hover:bg-transparent";

/**
 * The header +. On the Dashboard it makes projects and reaches backup and integrations.
 * In a project it adds a canvas, library, details or content, and resets the layout.
 */
export default function PanelsMenu({
  dashboard = false,
  onNewCanvas,
  onNewPanel,
  onReset,
}: {
  dashboard?: boolean;
  onNewCanvas: () => void;
  onNewPanel?: (kind: "library" | "details" | "content") => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const choices: {
    label: string;
    icon: React.ReactNode;
    run: () => void;
    disabled?: boolean;
  }[] = dashboard
    ? [
        {
          label: "New project",
          icon: <FolderPlus className="size-4" />,
          run: () => useDashboardStore.getState().beginNewProject(),
        },
        {
          label: "Integrations (none yet)",
          icon: <Plug className="size-4" />,
          run: () => undefined,
          disabled: true,
        },
      ]
    : [
        { label: "Canvas", icon: PANELS.canvas.icon, run: onNewCanvas },
        {
          label: "Library",
          icon: PANELS.library.icon,
          run: () => onNewPanel?.("library"),
        },
        {
          label: "Details",
          icon: PANELS.details.icon,
          run: () => onNewPanel?.("details"),
        },
        {
          label: "Content",
          icon: PANELS.content.icon,
          run: () => onNewPanel?.("content"),
        },
      ];

  const label = dashboard ? "New project and more" : "Add a panel";

  return (
    <div ref={root} className="relative">
      <Button
        type="button"
        variant={open ? "secondary" : "ghost"}
        size="sm"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="h-8 w-8 px-0"
      >
        <Plus className="size-4" />
      </Button>
      {open && (
        <div
          role="menu"
          className="bg-popover text-popover-foreground absolute top-full left-0 z-50 mt-1 min-w-48 rounded-md border p-1 text-sm shadow-md"
        >
          {choices.map((choice) => (
            <button
              key={choice.label}
              type="button"
              role="menuitem"
              disabled={choice.disabled}
              className={ITEM}
              onClick={() => {
                choice.run();
                setOpen(false);
              }}
            >
              <span className="text-muted-foreground">{choice.icon}</span>
              <span className="flex-1">{choice.label}</span>
            </button>
          ))}
          {!dashboard && (
            <>
              <div className="bg-border my-1 h-px" />
              <button
                type="button"
                role="menuitem"
                className={ITEM}
                onClick={() => {
                  onReset();
                  setOpen(false);
                }}
              >
                <RotateCcw className="text-muted-foreground size-4" />
                <span className="flex-1">Reset layout</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
