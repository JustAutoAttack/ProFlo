import { useEffect, useRef, useState } from "react";
import { Check, LayoutTemplate, Save, Star, Trash2 } from "lucide-react";
import type { DockviewApi } from "dockview-react";
import { Button } from "@/components/ui/button";
import { useConfirmStore } from "@/stores/confirm";
import { pushEvent } from "@/stores/feed";
import { MAX_NAME, useLayoutsStore } from "./layouts";

const ICON_BUTTON =
  "text-muted-foreground hover:bg-background hover:text-foreground flex size-6 shrink-0 items-center justify-center rounded";

/** The header's layouts button: save the arrangement of docks and panels, and switch between saved ones. */
export default function LayoutsMenu({
  getDock,
  disabled = false,
}: {
  getDock: () => DockviewApi | null;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const layouts = useLayoutsStore((state) => state.layouts);
  const current = useLayoutsStore((state) => state.current);
  const dirty = useLayoutsStore((state) => state.dirty);
  const preferred = useLayoutsStore((state) => state.preferred);
  const unsaved = dirty && current !== null;
  const names = Object.keys(layouts).sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" }),
  );

  useEffect(() => {
    void useLayoutsStore
      .getState()
      .load()
      .then(() => {
        const dock = getDock();
        if (dock) useLayoutsStore.getState().refreshDirty(dock);
      });
  }, [getDock]);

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

  const clean = name.trim();
  const replaces = names.some(
    (other) => other.toLowerCase() === clean.toLowerCase(),
  );

  function save(target: string) {
    const dock = getDock();
    if (!dock) return;
    const saved = useLayoutsStore.getState().save(target, dock);
    if (saved) {
      pushEvent(`Saved layout “${saved}”`);
      setName("");
    }
  }

  function apply(target: string) {
    const dock = getDock();
    if (!dock) return;
    if (useLayoutsStore.getState().apply(target, dock)) {
      pushEvent(`Switched to layout “${target}”`);
      setOpen(false);
    }
  }

  function remove(target: string) {
    setOpen(false);
    useConfirmStore.getState().ask({
      title: `Delete layout “${target}”?`,
      description: "The panels you have open now are not affected.",
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: () => useLayoutsStore.getState().remove(target),
    });
  }

  return (
    <div ref={root} className="relative">
      <Button
        type="button"
        variant={open ? "secondary" : "ghost"}
        size="sm"
        aria-label={unsaved ? "Layouts, unsaved changes" : "Layouts"}
        title={
          unsaved
            ? `Layouts: unsaved changes to “${current}”`
            : "Save and switch layouts"
        }
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
        className="relative h-8 w-8 px-0"
      >
        <LayoutTemplate className="size-4" />
        {unsaved && (
          <span
            aria-hidden
            className="bg-cta ring-background absolute top-1 right-1 size-2 rounded-full ring-2"
          />
        )}
      </Button>
      {open && (
        <div
          role="menu"
          className="bg-popover text-popover-foreground absolute top-full left-0 z-50 mt-1 w-64 rounded-md border p-1 text-sm shadow-md"
        >
          <div className="text-muted-foreground px-2 py-1 text-xs">Layouts</div>
          {unsaved && (
            <div className="bg-muted/50 mx-1 mb-1 flex items-center gap-2 rounded px-2 py-1.5 text-xs">
              <span
                aria-hidden
                className="bg-cta size-2 shrink-0 rounded-full"
              />
              <span className="min-w-0 flex-1 truncate">
                Unsaved changes to “{current}”
              </span>
            </div>
          )}
          {names.length === 0 && (
            <p className="text-muted-foreground px-2 pb-2 text-xs">
              None saved yet. Arrange your panels, then save them below.
            </p>
          )}
          {names.map((layout) => (
            <div
              key={layout}
              className="hover:bg-accent flex items-center gap-0.5 rounded px-1"
            >
              {layout === current && unsaved ? (
                <button
                  type="button"
                  className={ICON_BUTTON}
                  aria-label={`Save changes to ${layout}`}
                  title="Save your changes to this layout"
                  onClick={() => save(layout)}
                >
                  <Save className="size-3.5" />
                </button>
              ) : (
                <span aria-hidden className="size-6 shrink-0" />
              )}
              <button
                type="button"
                role="menuitem"
                className="flex min-w-0 flex-1 items-center gap-2 px-1 py-1.5 text-left"
                onClick={() => apply(layout)}
              >
                <span className="flex size-4 shrink-0 items-center justify-center">
                  {layout === current && <Check className="size-3.5" />}
                </span>
                <span className="min-w-0 flex-1 truncate">{layout}</span>
              </button>
              <button
                type="button"
                className={`${ICON_BUTTON} ${
                  layout === preferred ? "!text-[var(--dock-accent)]" : ""
                }`}
                aria-label={`Use ${layout} as the default layout`}
                title={
                  layout === preferred
                    ? "Default layout. Click to go back to the app's default"
                    : "Make this the layout Reset layout returns to"
                }
                onClick={() =>
                  useLayoutsStore
                    .getState()
                    .setPreferred(layout === preferred ? null : layout)
                }
              >
                <Star
                  className={`size-3.5 ${layout === preferred ? "fill-current" : ""}`}
                />
              </button>
              <button
                type="button"
                className={ICON_BUTTON}
                aria-label={`Delete layout ${layout}`}
                title="Delete this layout"
                onClick={() => remove(layout)}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
          <div className="bg-border my-1 h-px" />
          <div className="flex items-center gap-1 p-1">
            <input
              value={name}
              maxLength={MAX_NAME}
              placeholder="Name for the current layout"
              aria-label="Layout name"
              className="bg-background focus:ring-ring h-7 min-w-0 flex-1 rounded border px-2 text-xs outline-none focus:ring-1"
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && clean) save(clean);
              }}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs"
              disabled={!clean}
              onClick={() => save(clean)}
            >
              {replaces ? "Replace" : "Save"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
