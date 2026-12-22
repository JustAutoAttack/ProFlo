import { Button } from "@/components/ui/button";
import type { Placement } from "@/domain/library/library";
import { useLibraryStore } from "@/stores/library/library";
import { cropFromEdges, edgesFromCrop, room, type Edges } from "./cropMath";
import { NumberField } from "./NumberField";

/** Crop for one image: what to cut off each edge, in percent. Rotation lives in Transform. */
export function ImageAdjust({ placement }: { placement: Placement }) {
  const edges = edgesFromCrop(placement.crop);
  const cropped = Object.values(edges).some((edge) => edge > 0);
  const store = useLibraryStore.getState;

  function setEdge(edge: keyof Edges, value: number) {
    void store().setCrop(
      placement.id,
      cropFromEdges({ ...edges, [edge]: value }),
    );
  }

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
