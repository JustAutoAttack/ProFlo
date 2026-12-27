import { Label } from "@/components/Label";
import { Section } from "@/components/Section";
import { parseShape, type ShapeData } from "@/domain/canvas/shapes";
import ColorField from "@/modules/details/fields/ColorField";
import { useLibraryStore } from "@/stores/library/library";
import { FIELDSET, type Annotation } from "./annotationShared";

export function ShapeFields({
  object,
  readOnly,
}: {
  object: Annotation;
  readOnly: boolean;
}) {
  const data = parseShape(object.data);
  const apply = (patch: Partial<ShapeData>) =>
    void useLibraryStore
      .getState()
      .setData(object.id, JSON.stringify({ ...data, ...patch }));
  const fills = data.type === "rectangle" || data.type === "ellipse";
  return (
    <Section id="shape" title="Shape">
      <fieldset disabled={readOnly} className={FIELDSET}>
        <ColorField
          label="Outline color"
          value={data.color}
          fallback="#111827"
          onCommit={(color) => apply({ color })}
        />
        {fills && (
          <ColorField
            label="Fill color"
            value={data.fill}
            fallback="#ffffff"
            onCommit={(fill) => apply({ fill })}
          />
        )}
        {data.type === "rectangle" && (
          <div className="mb-3">
            <Label>Corner radius</Label>
            <input
              key={data.radius}
              type="number"
              min={0}
              defaultValue={Math.round(data.radius * 100) / 100}
              className="bg-background w-24 rounded-md border px-2 py-1 text-sm"
              onBlur={(event) => {
                const radius = Math.max(0, Number(event.target.value) || 0);
                if (radius !== data.radius) apply({ radius });
              }}
            />
          </div>
        )}
        <div className="mb-3">
          <Label>Thickness</Label>
          <input
            key={data.size}
            type="number"
            min={0.1}
            step={0.5}
            defaultValue={Math.round(data.size * 100) / 100}
            className="bg-background w-24 rounded-md border px-2 py-1 text-sm"
            onBlur={(event) => {
              const size = Number(event.target.value);
              if (size > 0 && size !== data.size) apply({ size });
            }}
          />
        </div>
      </fieldset>
    </Section>
  );
}
