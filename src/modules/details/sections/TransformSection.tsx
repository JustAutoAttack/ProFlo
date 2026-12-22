import { useState } from "react";
import { Lock, RotateCcw, RotateCw, Unlock, Undo2 } from "lucide-react";
import { Line } from "@/components/Line";
import { NumField } from "@/components/NumField";
import { Button } from "@/components/ui/button";
import { MIN_SIZE } from "@/engine/geometry/items";
import { minimumRect } from "@/modules/editing/transform/transform";
import type { Placement } from "@/domain/library/library";
import type { Rect } from "@/domain/canvas/space";
import { useLibraryStore } from "@/stores/library/library";
import { resizeAroundCenter } from "./resizeRect";

/** Location, size and rotation of one item, for every kind of object. */
export function TransformSection({ placement }: { placement: Placement }) {
  const { x, y, width, height } = placement.rect;
  const rotation = placement.rotation ?? 0;
  const [locked, setLocked] = useState(false);
  const store = useLibraryStore.getState;

  const setRect = (rect: Rect) =>
    store().setRects([{ placement: placement.id, rect }]);

  function resize(axis: "w" | "h", typed: number) {
    const next = resizeAroundCenter(placement.rect, axis, typed, locked);
    if (!next) return;
    return setRect(next);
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
