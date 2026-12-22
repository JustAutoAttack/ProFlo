import { useEffect, useRef, useState } from "react";
import { LayoutTemplate } from "lucide-react";
import type { DockviewApi } from "dockview-react";
import { Button } from "@/components/ui/button";
import { useConfirmStore } from "@/stores/ui/confirm";
import { pushEvent } from "@/stores/ui/feed";
import LayoutRow from "./LayoutRow";
import SaveLayoutForm from "./SaveLayoutForm";
import { useLayoutsStore } from "./layoutsStore";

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
            <LayoutRow
              key={layout}
              name={layout}
              isCurrent={layout === current}
              unsaved={unsaved}
              isPreferred={layout === preferred}
              onApply={() => apply(layout)}
              onSave={() => save(layout)}
              onTogglePreferred={() =>
                useLayoutsStore
                  .getState()
                  .setPreferred(layout === preferred ? null : layout)
              }
              onRemove={() => remove(layout)}
            />
          ))}
          <div className="bg-border my-1 h-px" />
          <SaveLayoutForm
            name={name}
            onNameChange={setName}
            replaces={replaces}
            onSave={save}
          />
        </div>
      )}
    </div>
  );
}
