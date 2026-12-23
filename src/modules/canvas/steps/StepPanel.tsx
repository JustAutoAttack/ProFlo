import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Scaling,
  Undo2,
} from "lucide-react";
import { ACTIVE } from "@/components/active";
import { Button } from "@/components/ui/button";
import { scaleSelection } from "@/modules/editing/transform/transformSelection";
import {
  resetRotation,
  resetSize,
  stepRotation,
} from "@/modules/editing/transform/transform";
import { useSelectionStore } from "@/stores/canvas/selection";
import { useStepStore } from "@/stores/canvas/steps";
import { useShiftHeld } from "./useShiftHeld";

const ROTATE_PRESETS = [5, 10, 15, 30, 45, 90];
const SCALE_PRESETS = [5, 10, 25, 50];

type Which = "rotate" | "scale";

function Action({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  const none = useSelectionStore((state) => state.selected.length === 0);
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      disabled={none}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

/** One snap control: an on/off button, and the step size with its menu. */
function Snap({
  name,
  unit,
  icon,
  on,
  value,
  presets,
  open,
  onToggle,
  onOpen,
  onPick,
  children,
}: {
  name: string;
  unit: string;
  icon: ReactNode;
  on: boolean;
  value: number;
  presets: number[];
  open: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onPick: (value: number) => void;
  children: ReactNode;
}) {
  return (
    <div className="relative flex items-center">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-pressed={on}
        aria-label={`${name} snapping`}
        title={`${name} snapping: ${on ? "on" : "off"}`}
        className={on ? ACTIVE : "text-muted-foreground"}
        onClick={onToggle}
      >
        {icon}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-expanded={open}
        aria-label={`${name} step`}
        className="gap-0.5 px-1.5 tabular-nums"
        onClick={onOpen}
      >
        {value}
        {unit}
        <ChevronDown className="size-3" />
      </Button>
      {open && (
        <div className="bg-popover text-popover-foreground absolute top-full right-0 z-30 mt-1.5 w-40 rounded-md border p-1 text-sm shadow-md">
          {presets.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`hover:bg-accent block w-full rounded px-2 py-1 text-left ${
                preset === value ? "bg-accent" : ""
              }`}
              onClick={() => onPick(preset)}
            >
              {preset}
              {unit}
            </button>
          ))}
          <label className="flex items-center justify-between px-2 py-1">
            Custom
            <input
              key={value}
              type="number"
              min={1}
              defaultValue={value}
              className="bg-background w-16 rounded border px-1 text-right"
              onBlur={(event) => {
                const next = Number(event.target.value);
                if (next > 0) onPick(next);
              }}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === "Enter") event.currentTarget.blur();
              }}
            />
          </label>
          <div className="bg-border my-1 h-px" />
          <div className="text-muted-foreground px-2 text-[11px]">
            Selection
          </div>
          <div className="flex justify-center gap-1">{children}</div>
        </div>
      )}
    </div>
  );
}

/** Snap settings at the top right of the canvas, laid out like a 3D editor's viewport bar. */
export default function StepPanel() {
  const steps = useStepStore();
  const shift = useShiftHeld();
  const [open, setOpen] = useState<Which | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const toggle = (which: Which) =>
    setOpen((now) => (now === which ? null : which));

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(null);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(null);
    }
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  return (
    <div
      ref={root}
      data-tool
      data-overlay
      role="group"
      aria-label="Snapping"
      className="bg-popover absolute top-3 right-[12.25rem] z-20 flex items-center gap-1 rounded-lg border p-0.5 shadow-sm"
      onPointerDown={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.stopPropagation()}
    >
      <Snap
        name="Rotation"
        unit="°"
        icon={<RotateCw className="size-4" />}
        on={steps.snapRotate || shift}
        value={steps.rotate}
        presets={ROTATE_PRESETS}
        open={open === "rotate"}
        onToggle={steps.toggleSnapRotate}
        onOpen={() => toggle("rotate")}
        onPick={steps.setRotate}
      >
        <Action
          label="Rotate counter-clockwise"
          onClick={() => void stepRotation(-1)}
        >
          <RotateCcw className="size-4" />
        </Action>
        <Action label="Rotate clockwise" onClick={() => void stepRotation(1)}>
          <RotateCw className="size-4" />
        </Action>
        <Action label="Reset rotation" onClick={() => void resetRotation()}>
          <Undo2 className="size-4" />
        </Action>
      </Snap>
      <div className="bg-border h-5 w-px" />
      <Snap
        name="Scale"
        unit="%"
        icon={<Scaling className="size-4" />}
        on={steps.snapScale || shift}
        value={steps.scale}
        presets={SCALE_PRESETS}
        open={open === "scale"}
        onToggle={steps.toggleSnapScale}
        onOpen={() => toggle("scale")}
        onPick={steps.setScale}
      >
        <Action
          label="Scale down"
          onClick={() => void scaleSelection(1 / (1 + steps.scale / 100))}
        >
          <Minus className="size-4" />
        </Action>
        <Action
          label="Scale up"
          onClick={() => void scaleSelection(1 + steps.scale / 100)}
        >
          <Plus className="size-4" />
        </Action>
        <Action label="Reset size" onClick={() => void resetSize()}>
          <Undo2 className="size-4" />
        </Action>
      </Snap>
    </div>
  );
}
