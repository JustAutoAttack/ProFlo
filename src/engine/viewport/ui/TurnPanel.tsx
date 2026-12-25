import {
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCombo } from "@/domain/shortcuts/registry";
import { isTurned, type FlipAxis, type Turn } from "@/engine/camera/turn";
import { ROTATE_STEPS, useViewTurnStore } from "@/stores/canvas/viewTurn";
import { useShortcutStore } from "@/stores/ui/shortcuts";

type Props = {
  turn: Turn;
  step: number;
  /** The middle of the view: what the buttons turn about. */
  center: { x: number; y: number };
  onRotate: (direction: 1 | -1, at: { x: number; y: number }) => void;
  onFlip: (axis: FlipAxis, at: { x: number; y: number }) => void;
  onReset: (at: { x: number; y: number }) => void;
};

/** Rotate and flip controls at the bottom right of the canvas. */
export default function TurnPanel({
  turn,
  step,
  center,
  onRotate,
  onFlip,
  onReset,
}: Props) {
  const bindings = useShortcutStore((state) => state.bindings);
  const buttons = [
    {
      label: "Rotate left",
      key: "view.rotateLeft",
      Icon: RotateCcw,
      run: () => onRotate(-1, center),
    },
    {
      label: "Rotate right",
      key: "view.rotateRight",
      Icon: RotateCw,
      run: () => onRotate(1, center),
    },
    {
      label: "Flip horizontal",
      key: "view.flipHorizontal",
      Icon: FlipHorizontal2,
      run: () => onFlip("horizontal", center),
    },
    {
      label: "Flip vertical",
      key: "view.flipVertical",
      Icon: FlipVertical2,
      run: () => onFlip("vertical", center),
    },
  ] as const;

  return (
    <div
      data-overlay
      className="bg-popover/90 absolute right-3 bottom-3 z-10 flex items-center gap-0.5 rounded-lg border p-1 shadow-sm backdrop-blur"
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {buttons.map(({ label, key, Icon, run }) => (
        <Button
          key={key}
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          title={`${label} (${formatCombo(bindings[key])})`}
          onClick={run}
        >
          <Icon className="size-4" />
        </Button>
      ))}
      <select
        value={step}
        aria-label="Rotation step"
        title="Rotation step"
        className="bg-popover h-7 rounded border px-1 text-xs"
        onChange={(event) =>
          useViewTurnStore.getState().setStep(Number(event.target.value))
        }
      >
        {ROTATE_STEPS.map((value) => (
          <option key={value} value={value}>
            {value}°
          </option>
        ))}
      </select>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={!isTurned(turn)}
        aria-label="Reset rotation and flip"
        title={`Reset rotation and flip (${formatCombo(bindings["view.resetTurn"])})`}
        className="min-w-12 tabular-nums"
        onClick={() => onReset(center)}
      >
        {Math.round(turn.angle)}°{turn.flipped ? " ⇋" : ""}
      </Button>
    </div>
  );
}
