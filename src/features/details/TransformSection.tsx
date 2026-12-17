import { useState, type ReactNode } from "react";
import { Lock, RotateCcw, RotateCw, Unlock, Undo2 } from "lucide-react";
import { MIN_SIZE } from "@/canvas/interaction/items";
import { Button } from "@/components/ui/button";
import { minimumRect } from "@/features/organize/transform";
import type { Placement } from "@/model/library";
import type { Rect } from "@/model/space";
import { useLibraryStore } from "@/stores/library";

const show = (n: number) => String(Math.round(n * 10) / 10);

/** A number you type into. The typed text is a draft that is dropped once the edit lands. */
function NumField({
  label,
  tag,
  value,
  min,
  onCommit,
}: {
  label: string;
  tag?: string;
  value: number;
  min?: number;
  onCommit: (value: number) => void | Promise<void>;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    const typed = Number(draft);
    const bad =
      draft.trim() === "" ||
      !Number.isFinite(typed) ||
      (min !== undefined && typed < min);
    if (bad || show(typed) === show(value)) {
      setDraft(null);
      return;
    }
    void Promise.resolve(onCommit(typed)).then(() => setDraft(null));
  }

  return (
    <label className="flex items-center gap-1 text-sm">
      {tag && <span className="text-muted-foreground text-xs">{tag}</span>}
      <input
        aria-label={label}
        inputMode="decimal"
        value={draft ?? show(value)}
        className="bg-background w-14 rounded border px-1.5 py-0.5 text-right text-sm"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
    </label>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-0.5">
      <span className="text-muted-foreground text-xs">{label}</span>
      <div className="flex items-center gap-1">{children}</div>
    </div>
  );
}

/** Location, size and rotation of one item, for every kind of object. */
export function TransformSection({ placement }: { placement: Placement }) {
  const { x, y, width, height } = placement.rect;
  const rotation = placement.rotation ?? 0;
  const [locked, setLocked] = useState(false);
  const store = useLibraryStore.getState;

  const setRect = (rect: Rect) =>
    store().setRects([{ placement: placement.id, rect }]);

  function resize(axis: "w" | "h", typed: number) {
    let nw = axis === "w" ? typed : width;
    let nh = axis === "h" ? typed : height;
    if (locked) {
      if (axis === "w") nh = (typed * height) / width;
      else nw = (typed * width) / height;
    }
    if (nw < MIN_SIZE || nh < MIN_SIZE) return;
    const cx = x + width / 2;
    const cy = y + height / 2;
    return setRect({ x: cx - nw / 2, y: cy - nh / 2, width: nw, height: nh });
  }

  const atMinimum = Math.min(width, height) <= MIN_SIZE + 0.01;

  return (
    <div>
      <Line label="Location">
        <NumField
          label="X"
          tag="X"
          value={x}
          onCommit={(n) => setRect({ x: n, y, width, height })}
        />
        <NumField
          label="Y"
          tag="Y"
          value={y}
          onCommit={(n) => setRect({ x, y: n, width, height })}
        />
      </Line>

      <Line label="Size">
        <NumField
          label="Width"
          tag="W"
          value={width}
          min={MIN_SIZE}
          onCommit={(n) => resize("w", n)}
        />
        <NumField
          label="Height"
          tag="H"
          value={height}
          min={MIN_SIZE}
          onCommit={(n) => resize("h", n)}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-pressed={locked}
          aria-label="Keep proportions"
          title={locked ? "Proportions locked" : "Lock proportions"}
          onClick={() => setLocked((value) => !value)}
        >
          {locked ? (
            <Lock className="size-3.5" />
          ) : (
            <Unlock className="size-3.5" />
          )}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={atMinimum}
          aria-label="Reset size"
          title="Reset size to its minimum"
          onClick={() => void setRect(minimumRect(placement.rect))}
        >
          <Undo2 className="size-3.5" />
        </Button>
      </Line>

      <Line label="Rotation">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Rotate 90° left"
          title="Rotate 90° left"
          onClick={() => void store().setRotation(placement.id, rotation - 90)}
        >
          <RotateCcw className="size-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Rotate 90° right"
          title="Rotate 90° right"
          onClick={() => void store().setRotation(placement.id, rotation + 90)}
        >
          <RotateCw className="size-3.5" />
        </Button>
        <NumField
          label="Rotation in degrees"
          tag="°"
          value={rotation}
          onCommit={(n) => store().setRotation(placement.id, n)}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={Math.round(rotation * 10) === 0}
          aria-label="Reset rotation"
          title="Reset rotation to 0°"
          onClick={() => void store().setRotation(placement.id, 0)}
        >
          <Undo2 className="size-3.5" />
        </Button>
      </Line>
    </div>
  );
}
