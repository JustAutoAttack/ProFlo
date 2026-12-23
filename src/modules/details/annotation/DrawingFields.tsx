import { Label } from "@/components/Label";
import { Section } from "@/components/Section";
import ColorField from "@/modules/details/fields/ColorField";
import { parseDrawing } from "@/domain/canvas/annotations";
import { useLibraryStore } from "@/stores/library/library";
import { patchStrokes } from "./annotationEdits";
import { FIELDSET, type Annotation } from "./annotationShared";

export function DrawingFields({
  object,
  readOnly,
}: {
  object: Annotation;
  readOnly: boolean;
}) {
  const data = parseDrawing(object.data);
  const first = data.strokes[0];
  if (!first) return null;
  const apply = (patch: { color?: string; size?: number }) =>
    void useLibraryStore
      .getState()
      .setData(object.id, patchStrokes(data, patch));
  return (
    <Section id="stroke" title="Stroke">
      <fieldset disabled={readOnly} className={FIELDSET}>
        <ColorField
          label="Stroke color"
          value={first.color}
          fallback={first.color}
          onCommit={(color) => color && apply({ color })}
        />
        <div className="mb-3">
          <Label>Thickness</Label>
          <input
            key={first.size}
            type="number"
            min={0.1}
            step={0.5}
            defaultValue={Math.round(first.size * 100) / 100}
            className="bg-background w-24 rounded-md border px-2 py-1 text-sm"
            onBlur={(event) => {
              const size = Number(event.target.value);
              if (size > 0 && size !== first.size) apply({ size });
            }}
          />
        </div>
      </fieldset>
    </Section>
  );
}
