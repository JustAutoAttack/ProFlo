import type { Id } from "@/domain/library/library";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Folder, LayoutTemplate } from "lucide-react";
import { MenuSeparator } from "@/components/MenuSeparator";
import { useLayoutsStore } from "@/modules/workspaces";
import { useBrushStore } from "@/stores/canvas/brush";
import { useLibraryStore } from "@/stores/library/library";
import {
  CREATE_KINDS,
  ERASER_SIZES,
  OPEN_TARGETS,
  ROTATE_DEGREES,
  SCALE_FACTORS,
  ZOOM_PERCENTS,
  useQuickSlots,
  type SlotAction,
} from "@/stores/ui/quickSlots";
import {
  describeSlot,
  encodeAction,
  type DescribeContext,
} from "./quickSlotModel";

const MENU_WIDTH = 272;

function Item({
  selected,
  onPick,
  children,
}: {
  selected: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      className="hover:bg-accent flex w-full items-center gap-2 rounded px-2 py-1 text-left"
      onClick={onPick}
    >
      <span className="flex size-4 shrink-0 items-center justify-center">
        {selected && <Check className="size-3.5" />}
      </span>
      {children}
    </button>
  );
}

/** One fixed choice: its icon and name come from the shared description. */
function ActionItem({
  action,
  ctx,
  current,
  pick,
}: {
  action: SlotAction;
  ctx: DescribeContext;
  current: string;
  pick: (action: SlotAction) => void;
}) {
  const shown = describeSlot(action, ctx);
  return (
    <Item
      selected={current === encodeAction(action)}
      onPick={() => pick(action)}
    >
      {shown?.icon}
      <span className="min-w-0 flex-1 truncate">{shown?.name}</span>
    </Item>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return (
    <>
      <MenuSeparator />
      <div className="text-muted-foreground px-2 pt-1 pb-0.5 text-[11px]">
        {children}
      </div>
    </>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground px-2 pb-2 text-xs">{children}</p>;
}

type Place = {
  left: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
};

/** What a quick slot does. The key itself is set like any other shortcut. */
export default function QuickSlotPicker({ slot }: { slot: number }) {
  const action = useQuickSlots((state) => state.slots[slot - 1]);
  const presets = useBrushStore((state) => state.presets);
  const layouts = useLayoutsStore((state) => state.layouts);
  const library = useLibraryStore((state) => state.library);
  const [place, setPlace] = useState<Place | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const open = place !== null;

  useEffect(() => {
    void useQuickSlots.getState().load();
    void useLayoutsStore.getState().load();
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = () => setPlace(null);
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (trigger.current?.contains(target) || menu.current?.contains(target))
        return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onScroll = (event: Event) => {
      if (menu.current?.contains(event.target as Node)) return;
      close();
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const projects: { id: Id; title: string }[] = [];
  for (const object of Object.values(library.objects)) {
    if (object.kind === "space" && object.project) {
      projects.push({ id: object.id, title: object.title });
    }
  }
  projects.sort((a, b) => a.title.localeCompare(b.title));
  const layoutNames = Object.keys(layouts).sort((a, b) => a.localeCompare(b));

  const ctx: DescribeContext = {
    presets,
    layouts,
    objects: library.objects as Record<Id, { title: string } | undefined>,
  };
  const shown = describeSlot(action, ctx);
  const current = encodeAction(action);

  function toggle() {
    if (place) {
      setPlace(null);
      return;
    }
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const down = below >= 220 || below >= above;
    setPlace({
      left: Math.max(
        8,
        Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8),
      ),
      ...(down
        ? { top: rect.bottom + 4 }
        : { bottom: window.innerHeight - rect.top + 4 }),
      maxHeight: Math.min(420, down ? below : above),
    });
  }

  function pick(next: SlotAction | null) {
    useQuickSlots.getState().assign(slot, next);
    setPlace(null);
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Quick slot ${slot}: ${
          shown ? `${shown.kind} ${shown.name}` : "not set"
        }. Change what it does`}
        title={
          shown ? `${shown.kind}: ${shown.name}` : "Choose what this slot does"
        }
        className="bg-background hover:bg-accent flex h-8 w-56 items-center gap-2 rounded-md border px-2 text-left text-sm"
        onClick={toggle}
      >
        {shown ? shown.icon : <span className="size-4 shrink-0" />}
        <span className="min-w-0 flex-1 truncate">
          {shown ? (
            <>
              <span className="text-muted-foreground">{shown.kind}: </span>
              <span className={shown.missing ? "text-destructive" : ""}>
                {shown.name}
                {shown.missing ? " (missing)" : ""}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">Not set</span>
          )}
        </span>
        <ChevronDown className="text-muted-foreground size-3.5 shrink-0" />
      </button>
      {place &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            data-quick-slot-menu
            className="bg-popover text-popover-foreground fixed z-50 overflow-y-auto rounded-md border p-1 text-sm shadow-md"
            style={{
              width: MENU_WIDTH,
              left: place.left,
              top: place.top,
              bottom: place.bottom,
              maxHeight: place.maxHeight,
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <Item selected={current === ""} onPick={() => pick(null)}>
              <span className="text-muted-foreground">Nothing</span>
            </Item>

            <Heading>Brush</Heading>
            {presets.length === 0 && (
              <Hint>No saved brushes yet. Save one in the brush menu.</Hint>
            )}
            {presets.map((preset) => (
              <Item
                key={preset.name}
                selected={current === `brush:${preset.name}`}
                onPick={() => pick({ type: "brush", name: preset.name })}
              >
                <span
                  aria-hidden
                  className="size-3 shrink-0 rounded-full border"
                  style={{ backgroundColor: preset.color }}
                />
                <span className="min-w-0 flex-1 truncate">{preset.name}</span>
                <span className="text-muted-foreground text-xs">
                  {preset.size}px
                </span>
              </Item>
            ))}

            <Heading>Eraser size</Heading>
            {ERASER_SIZES.map((size) => (
              <ActionItem
                key={size}
                action={{ type: "eraser", size }}
                ctx={ctx}
                current={current}
                pick={pick}
              />
            ))}

            <Heading>Layout</Heading>
            {layoutNames.length === 0 && (
              <Hint>
                No saved layouts yet. Save one from the Layouts button.
              </Hint>
            )}
            {layoutNames.map((name) => (
              <Item
                key={name}
                selected={current === `layout:${name}`}
                onPick={() => pick({ type: "layout", name })}
              >
                <LayoutTemplate className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{name}</span>
              </Item>
            ))}

            <Heading>Go to project</Heading>
            {projects.length === 0 && <Hint>No projects yet.</Hint>}
            {projects.map((project) => (
              <Item
                key={project.id}
                selected={current === `project:${project.id}`}
                onPick={() => pick({ type: "project", id: project.id })}
              >
                <Folder className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{project.title}</span>
              </Item>
            ))}

            <Heading>Navigate</Heading>
            <ActionItem
              action={{ type: "exit" }}
              ctx={ctx}
              current={current}
              pick={pick}
            />

            <Heading>Open</Heading>
            {OPEN_TARGETS.map((target) => (
              <ActionItem
                key={target.id}
                action={{ type: "open", target: target.id }}
                ctx={ctx}
                current={current}
                pick={pick}
              />
            ))}

            <Heading>New object</Heading>
            {CREATE_KINDS.map((kind) => (
              <ActionItem
                key={kind.id}
                action={{ type: "create", kind: kind.id }}
                ctx={ctx}
                current={current}
                pick={pick}
              />
            ))}

            <Heading>Rotate selection</Heading>
            {ROTATE_DEGREES.map((degrees) => (
              <ActionItem
                key={degrees}
                action={{ type: "rotate", degrees }}
                ctx={ctx}
                current={current}
                pick={pick}
              />
            ))}

            <Heading>Scale selection</Heading>
            {SCALE_FACTORS.map((factor) => (
              <ActionItem
                key={factor}
                action={{ type: "scale", factor }}
                ctx={ctx}
                current={current}
                pick={pick}
              />
            ))}

            <Heading>Zoom</Heading>
            {ZOOM_PERCENTS.map((percent) => (
              <ActionItem
                key={percent}
                action={{ type: "zoom", percent }}
                ctx={ctx}
                current={current}
                pick={pick}
              />
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
