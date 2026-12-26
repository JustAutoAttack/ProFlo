import ShapeObject from "@/engine/scene/objects/shape/ShapeObject";
import { draftData, useShapeDraft } from "@/engine/viewport/tools/shapeTool";

export function ShapeDraft({ canvasId }: { canvasId: string }) {
  const draft = useShapeDraft((state) => state.draft);
  if (!draft?.dragged || draft.canvasId !== canvasId) return null;
  return (
    <ShapeObject
      rect={draft.rect}
      data={draftData(draft)}
      rotation={draft.rotation}
    />
  );
}
