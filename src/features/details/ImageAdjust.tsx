import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Placement } from "@/model/library";
import { useLibraryStore } from "@/stores/library";

const round = (n: number) => Math.round(n * 10) / 10;
/** At least this much of the picture must stay visible, in percent. */
const MIN_VISIBLE = 5;

function NumberField({
  label,
  value,
  min,
  max,
  suffix,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix: string;
  onCommit: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));

  function commit() {
    const typed = Number(text);
    if (text.trim() === "" || !Number.isFinite(typed)) {
      setText(String(value));
      return;
    }
    const next = round(Math.min(max, Math.max(min, typed)));
    setText(String(next));
    if (next !== value) onCommit(next);
  }

  return (
    <label className="flex items-center gap-1.5 text-xs">
      <span className="text-muted-foreground w-12">{label}</span>
      <input
        type="text"
        inputMode="decimal"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            setText(String(value));
            event.currentTarget.blur();
          }
        }}
        className="bg-background w-16 rounded border px-1.5 py-1 text-sm"
      />
      <span className="text-muted-foreground">{suffix}</span>
    </label>
  );
}

/** Crop for one image: what to cut off each edge, in percent. Rotation lives in Transform. */
export function ImageAdjust({ placement }: { placement: Placement }) {
  const crop = placement.crop ?? { x: 0, y: 0, width: 1, height: 1 };
  const edges = {
    left: round(crop.x * 100),
    top: round(crop.y * 100),
    right: round((1 - crop.x - crop.width) * 100),
    bottom: round((1 - crop.y - crop.height) * 100),
  };
  const cropped = Object.values(edges).some((edge) => edge > 0);
  const store = useLibraryStore.getState;

  function setEdge(edge: keyof typeof edges, value: number) {
    const next = { ...edges, [edge]: value };
    const full = next.left + next.top + next.right + next.bottom === 0;
    void store().setCrop(
      placement.id,
      full
        ? null
        : {
            x: next.left / 100,
            y: next.top / 100,
            width: 1 - (next.left + next.right) / 100,
            height: 1 - (next.top + next.bottom) / 100,
          },
    );
  }

  const room = (a: number, b: number) => 100 - MIN_VISIBLE - a - b;

  return (
    <div>
      <p className="text-muted-foreground mb-1.5 text-[11px]">
        How much to cut from each edge.
      </p>
      <div className="grid grid-cols-1 gap-1.5">
        <NumberField
          key={`l${edges.left}`}
          label="Left"
          value={edges.left}
          min={0}
          max={room(edges.right, 0)}
          suffix="%"
          onCommit={(value) => setEdge("left", value)}
        />
        <NumberField
          key={`t${edges.top}`}
          label="Top"
          value={edges.top}
          min={0}
          max={room(edges.bottom, 0)}
          suffix="%"
          onCommit={(value) => setEdge("top", value)}
        />
        <NumberField
          key={`r${edges.right}`}
          label="Right"
          value={edges.right}
          min={0}
          max={room(edges.left, 0)}
          suffix="%"
          onCommit={(value) => setEdge("right", value)}
        />
        <NumberField
          key={`b${edges.bottom}`}
          label="Bottom"
          value={edges.bottom}
          min={0}
          max={room(edges.top, 0)}
          suffix="%"
          onCommit={(value) => setEdge("bottom", value)}
        />
      </div>
      {cropped && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2"
          onClick={() => void store().setCrop(placement.id, null)}
        >
          Remove crop
        </Button>
      )}
    </div>
  );
}
