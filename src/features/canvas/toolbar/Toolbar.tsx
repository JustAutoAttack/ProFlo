import {
  Pencil,
  ChevronDown,
  ChevronRight,
  Eraser,
  Hand,
  MousePointer2,
  Plus,
  Tag,
  Type,
  X,
} from "lucide-react";
import ColorCircle from "@/components/ColorCircle";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useBrushStore } from "@/stores/brush";
import { MAX_ERASER, MIN_ERASER, useEraserStore } from "@/stores/eraser";
import { useSettingsStore } from "@/stores/settings";
import { type Tool } from "@/stores/tool";
import { setCanvasTool, useCanvasTool, useCanvasStore } from "@/stores/canvas";
import ArrangePanel from "../../organization/auto-layout/ArrangePanel";
import StepPanel from "../steps/StepPanel";
import { formatCombo } from "@/model/shortcuts/registry";
import { useShortcutStore } from "@/stores/shortcuts";

const TOOLS: { id: Tool; label: string; key: string; icon: React.ReactNode }[] =
  [
    {
      id: "select",
      label: "Select",
      key: "V",
      icon: <MousePointer2 className="size-4" />,
    },
    {
      id: "pan",
      label: "Pan",
      key: "M",
      icon: <Hand className="size-4" />,
    },
    {
      id: "brush",
      label: "Drawing",
      key: "D",
      icon: <Pencil className="size-4" />,
    },
    { id: "text", label: "Text", key: "T", icon: <Type className="size-4" /> },
    {
      id: "eraser",
      label: "Eraser",
      key: "E",
      icon: <Eraser className="size-4" />,
    },
  ];

/** Remembered while the app runs, so the menu stays as you left it. */
const menuCollapsed = { brush: false, eraser: false };

/** Named brushes: a color and a size you can switch back to. */
function BrushPresets() {
  const { presets, color, size, savePreset, applyPreset, removePreset } =
    useBrushStore();
  const [name, setName] = useState("");
  const add = () => {
    savePreset(name);
    setName("");
  };
  return (
    <div className="border-t pt-3">
      <div className="text-muted-foreground mb-2">Brushes</div>
      <div className="max-h-32 overflow-y-auto">
        {presets.map((preset) => (
          <div key={preset.name} className="flex items-center gap-1">
            <button
              type="button"
              aria-pressed={preset.color === color && preset.size === size}
              className="flex min-w-0 flex-1 items-center gap-2 rounded px-1 py-1 text-left"
              onClick={() => applyPreset(preset.name)}
            >
              <span
                aria-hidden
                className="size-3 shrink-0 rounded-full border"
                style={{ backgroundColor: preset.color }}
              />
              <span className="min-w-0 flex-1 truncate">{preset.name}</span>
              <span>{preset.size}px</span>
            </button>
            <button
              type="button"
              aria-label={`Delete brush ${preset.name}`}
              title="Delete this brush"
              className="text-muted-foreground flex size-5 items-center justify-center rounded"
              onClick={() => removePreset(preset.name)}
            >
              <X className="size-3" />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-1 flex items-center gap-1">
        <input
          value={name}
          maxLength={40}
          placeholder="Name this brush"
          aria-label="Brush name"
          className="bg-background h-7 min-w-0 flex-1 rounded border px-2"
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter") add();
          }}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!name.trim()}
          onClick={add}
        >
          Save
        </Button>
      </div>
    </div>
  );
}

/** A tool menu that sits beside the tool list and can always be collapsed. */
function MenuShell({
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
    <div className="bg-popover text-popover-foreground w-56 rounded-md border p-3 text-xs shadow-md">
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

function BrushOptions() {
  const brush = useBrushStore();
  return (
    <MenuShell
      kind="brush"
      title="Brush"
      summary={
        <>
          <span
            aria-hidden
            className="size-3 rounded-full border"
            style={{ backgroundColor: brush.color }}
          />
          <span className="text-muted-foreground">{brush.size}px</span>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Size</span>
          <span className="flex items-center gap-1">
            <input
              key={brush.size}
              type="number"
              min={1}
              max={200}
              defaultValue={brush.size}
              aria-label="Brush size in pixels"
              className="bg-background h-6 w-14 rounded border px-1 text-right"
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              onBlur={(event) => {
                const typed = Math.round(Number(event.currentTarget.value));
                const size = typed >= 1 ? Math.min(200, typed) : brush.size;
                event.currentTarget.value = String(size);
                brush.setSize(size);
              }}
            />
            px
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={80}
          value={brush.size}
          onChange={(event) => brush.setSize(Number(event.target.value))}
          className="w-full"
        />
      </div>
      <div className="flex justify-center">
        <svg width={180} height={Math.max(24, brush.size + 8)}>
          <line
            x1={brush.size / 2 + 4}
            y1="50%"
            x2={176 - brush.size / 2}
            y2="50%"
            stroke={brush.color}
            strokeWidth={brush.size}
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className="flex flex-col gap-2">
        <div className="text-muted-foreground">Palette</div>
        <div className="flex flex-wrap items-center gap-1.5">
          {brush.palette.map((color) => (
            <button
              data-tool
              key={color}
              type="button"
              title="Click to use, right-click to remove"
              aria-label={`Use ${color}`}
              onClick={() => brush.setColor(color)}
              onContextMenu={(event) => {
                event.preventDefault();
                brush.removeColor(color);
              }}
              className={`size-5 rounded-full border ${
                brush.color.toLowerCase() === color.toLowerCase()
                  ? "ring-primary ring-2 ring-offset-1"
                  : ""
              }`}
              style={{ backgroundColor: color }}
            />
          ))}
          <button
            type="button"
            title="Add the current color to the palette"
            aria-label="Add color to palette"
            onClick={() => brush.addColor(brush.color)}
            className="text-muted-foreground flex size-5 items-center justify-center rounded-full border border-dashed"
          >
            <Plus className="size-3" />
          </button>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <ColorCircle
          label="Brush color"
          value={brush.color}
          onChange={brush.setColor}
        />
        <span className="text-muted-foreground">{brush.color}</span>
      </div>
      <BrushPresets />
    </MenuShell>
  );
}

function EraserOptions() {
  const { size, setSize } = useEraserStore();
  return (
    <MenuShell
      kind="eraser"
      title="Eraser"
      summary={<span className="text-muted-foreground">{size}px</span>}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Size</span>
          <span className="flex items-center gap-1">
            <input
              key={size}
              type="number"
              min={MIN_ERASER}
              max={MAX_ERASER}
              defaultValue={size}
              aria-label="Eraser size in pixels"
              className="bg-background h-6 w-14 rounded border px-1 text-right"
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              onBlur={(event) => {
                const typed = Number(event.currentTarget.value);
                if (Number.isFinite(typed)) setSize(typed);
                event.currentTarget.value = String(
                  useEraserStore.getState().size,
                );
              }}
            />
            px
          </span>
        </div>
        <input
          type="range"
          min={MIN_ERASER}
          max={MAX_ERASER}
          value={size}
          onChange={(event) => setSize(Number(event.target.value))}
          className="w-full"
        />
      </div>
      <div className="flex h-12 items-center justify-center">
        <span
          aria-hidden
          className="rounded-full border"
          style={{ width: Math.min(size, 44), height: Math.min(size, 44) }}
        />
      </div>
    </MenuShell>
  );
}

/** The tool palette at the left of the canvas. */
export default function Toolbar({ canvasId }: { canvasId: string }) {
  const tool = useCanvasTool(canvasId);
  useEffect(() => {
    void useEraserStore.getState().load();
  }, []);
  // Choosing a tool here is for this canvas, and makes it the active one
  const setTool = (next: Tool) => {
    setCanvasTool(canvasId, next);
    useCanvasStore.getState().setActive(canvasId);
  };
  const bindings = useShortcutStore((state) => state.bindings);
  const showNames = useSettingsStore((state) => state.settings.showNames);
  return (
    <>
      <StepPanel />
      <div
        data-tool
        className="absolute top-14 left-3 z-10 flex items-start gap-2"
        onPointerDown={(event) => event.stopPropagation()}
        onWheel={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onContextMenu={(event) => event.stopPropagation()}
      >
        <div className="flex flex-col items-start gap-2">
          <div className="bg-popover flex flex-col gap-0.5 rounded-lg border p-0.5 shadow-sm">
            {TOOLS.map((entry) => (
              <Button
                key={entry.id}
                type="button"
                variant={tool === entry.id ? "secondary" : "ghost"}
                size="icon-sm"
                aria-pressed={tool === entry.id}
                aria-label={entry.label}
                title={(() => {
                  const combo =
                    bindings[`tool.${entry.id}` as keyof typeof bindings];
                  return combo
                    ? `${entry.label} (${formatCombo(combo)})`
                    : entry.label;
                })()}
                onClick={() => setTool(entry.id)}
              >
                {entry.icon}
              </Button>
            ))}
          </div>
          <ArrangePanel />
        </div>
        {tool === "brush" && <BrushOptions />}
        {tool === "eraser" && <EraserOptions />}
      </div>
      <div
        data-tool
        data-names-toggle
        className="bg-popover absolute bottom-3 left-3 z-10 rounded-lg border p-0.5 shadow-sm"
        onPointerDown={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onContextMenu={(event) => event.stopPropagation()}
      >
        <Button
          type="button"
          variant={showNames ? "secondary" : "ghost"}
          size="sm"
          aria-pressed={showNames}
          title="Show or hide object names"
          onClick={() =>
            useSettingsStore.getState().update({ showNames: !showNames })
          }
        >
          <Tag className="size-4" />
          {showNames ? "Names on" : "Names off"}
        </Button>
      </div>
    </>
  );
}
