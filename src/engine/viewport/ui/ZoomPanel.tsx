import { useState } from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCombo } from "@/features/shortcuts/registry";
import { useShortcutStore } from "@/features/shortcuts/store";

type Props = {
  /** Current zoom as a percentage above the zoomed-out floor: 0 is all the way out. */
  percent: number;
  /** How far the exit meter is filled, 0 to 1. */
  pressure: number;
  /** Name of the key to hold while scrolling out to leave the space. */
  unlockKey: string;
  /** False at Home, where there is nothing to leave to. */
  inSpace: boolean;
  /** Shown as a tooltip, for diagnosing zoom problems. */
  info: string;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onSetPercent: (percent: number) => void;
};

/** Zoom controls at the top right of the canvas, with the meter that fills before you leave a space. */
export default function ZoomPanel({
  percent,
  pressure,
  unlockKey,
  inSpace,
  info,
  onZoomIn,
  onZoomOut,
  onFit,
  onSetPercent,
}: Props) {
  const bindings = useShortcutStore((state) => state.bindings);
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? String(Math.round(percent));

  function commit() {
    if (text !== null) {
      const value = Number.parseFloat(text);
      if (Number.isFinite(value) && value >= 0) onSetPercent(value);
    }
    setText(null);
  }

  return (
    <div
      data-overlay
      className="bg-popover/90 absolute top-3 right-3 z-10 w-fit rounded-lg border p-1 shadow-sm backdrop-blur"
      title={info}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div className="flex items-center gap-0.5">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Zoom out"
          title={`Zoom out (${formatCombo(bindings["view.zoomOut"])})`}
          onClick={onZoomOut}
        >
          <Minus className="size-4" />
        </Button>
        <label className="flex min-w-0 flex-1 items-center justify-center text-sm">
          <input
            aria-label="Zoom percentage"
            inputMode="decimal"
            value={shown}
            className="w-10 rounded bg-transparent text-right tabular-nums outline-none focus:ring-1 focus:ring-ring"
            onChange={(event) => setText(event.target.value)}
            onFocus={(event) => event.target.select()}
            onBlur={() => setText(null)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                commit();
                event.currentTarget.blur();
              } else if (event.key === "Escape") {
                setText(null);
                event.currentTarget.blur();
              }
            }}
          />
          <span className="text-muted-foreground">%</span>
        </label>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Zoom in"
          title={`Zoom in (${formatCombo(bindings["view.zoomIn"])})`}
          onClick={onZoomIn}
        >
          <Plus className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Fit view"
          title={`Fit view: zoom all the way out, staying in this space (${formatCombo(bindings["view.fit"])})`}
          onClick={onFit}
        >
          <Maximize className="size-4" />
        </Button>
      </div>
      {inSpace && (
        <div className="mt-1 px-1 pb-0.5">
          <div
            className="bg-muted h-1.5 overflow-hidden rounded-full"
            role="progressbar"
            aria-label={`Hold ${unlockKey} and scroll out to leave this space`}
            title={`Hold ${unlockKey} and scroll out past the edge to leave this space`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pressure * 100)}
          >
            <div
              className="bg-primary h-full rounded-full"
              style={{ width: `${Math.min(1, pressure) * 100}%` }}
            />
          </div>
          <div className="text-muted-foreground mt-1 text-[10px] leading-none">
            {pressure > 0
              ? "Keep scrolling to leave this space"
              : `Hold ${unlockKey} and scroll out to leave, or press Esc`}
          </div>
        </div>
      )}
    </div>
  );
}
