import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Maximize2,
} from "lucide-react";
import { fitFontSize } from "@/engine/scene/objects/text/fitText";
import { ACTIVE } from "@/components/active";
import { Button } from "@/components/ui/button";
import { parseDrawing, parseText, type TextData } from "@/model/annotations";
import type { LibraryObject, Placement } from "@/model/library";
import { useLibraryStore } from "@/stores/library";
import { Check } from "./Check";
import ColorField from "./ColorField";
import { Label } from "./Label";
import { Section } from "./Section";

type Annotation = Extract<LibraryObject, { kind: "text" | "drawing" }>;

const FIELDSET = "m-0 min-w-0 border-0 p-0";

export function TextFields({
  object,
  placement,
  readOnly,
}: {
  object: Annotation;
  placement: Placement;
  readOnly: boolean;
}) {
  const data = parseText(object.data);
  const { width, height } = placement.rect;
  const fitted = data.autoFit ? fitFontSize(data, width, height) : data.size;
  const shown = Math.round(fitted * 10) / 10;
  const apply = (patch: Partial<TextData>) =>
    void useLibraryStore
      .getState()
      .setData(object.id, JSON.stringify({ ...data, ...patch }));
  const on = (active: boolean) => (active ? ACTIVE : undefined);

  return (
    <>
      <Section id="typography" title="Typography">
        <fieldset disabled={readOnly} className={FIELDSET}>
          <div className="mb-3">
            <Label>Size</Label>
            <div className="flex items-center gap-1.5">
              <input
                key={`${data.autoFit}-${shown}`}
                type="number"
                min={1}
                defaultValue={shown}
                className="bg-background w-24 rounded-md border px-2 py-1 text-sm"
                onBlur={(event) => {
                  const size = Number(event.target.value);
                  if (size > 0 && Math.abs(size - shown) > 0.05) {
                    apply({ size, autoFit: false });
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={data.autoFit}
                title="Make the text as large as fits its box"
                className={on(data.autoFit)}
                onClick={() =>
                  apply(
                    data.autoFit
                      ? { autoFit: false, size: Math.round(fitted * 100) / 100 }
                      : { autoFit: true },
                  )
                }
              >
                <Maximize2 className="size-3.5" />
                Fit to box
              </Button>
            </div>
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-1">
            <Button
              type="button"
              size="icon-sm"
              variant="outline"
              aria-label="Bold"
              aria-pressed={data.bold}
              className={on(data.bold)}
              onClick={() => apply({ bold: !data.bold })}
            >
              <Bold className="size-3.5" />
            </Button>
            <Button
              type="button"
              size="icon-sm"
              variant="outline"
              aria-label="Italic"
              aria-pressed={data.italic}
              className={on(data.italic)}
              onClick={() => apply({ italic: !data.italic })}
            >
              <Italic className="size-3.5" />
            </Button>
            <span className="bg-border mx-1 h-5 w-px" />
            <Button
              type="button"
              size="icon-sm"
              variant="outline"
              aria-label="Align left"
              aria-pressed={data.align === "left"}
              className={on(data.align === "left")}
              onClick={() => apply({ align: "left" })}
            >
              <AlignLeft className="size-3.5" />
            </Button>
            <Button
              type="button"
              size="icon-sm"
              variant="outline"
              aria-label="Align center"
              aria-pressed={data.align === "center"}
              className={on(data.align === "center")}
              onClick={() => apply({ align: "center" })}
            >
              <AlignCenter className="size-3.5" />
            </Button>
            <Button
              type="button"
              size="icon-sm"
              variant="outline"
              aria-label="Align right"
              aria-pressed={data.align === "right"}
              className={on(data.align === "right")}
              onClick={() => apply({ align: "right" })}
            >
              <AlignRight className="size-3.5" />
            </Button>
          </div>
          <ColorField
            label="Text color"
            value={data.color}
            fallback={data.color}
            onCommit={(color) => color && apply({ color })}
          />
        </fieldset>
      </Section>

      <Section id="textbox" title="Box">
        <fieldset disabled={readOnly} className={FIELDSET}>
          <Check
            label="Show background"
            checked={data.showFill}
            onChange={(showFill) => apply({ showFill })}
          />
          <ColorField
            label="Background color"
            value={data.fill}
            fallback={data.fill}
            onCommit={(fill) => fill && apply({ fill, showFill: true })}
          />
          <Check
            label="Show border"
            checked={data.showStroke}
            onChange={(showStroke) => apply({ showStroke })}
          />
          <ColorField
            label="Border color"
            value={data.stroke}
            fallback={data.stroke}
            onCommit={(stroke) => stroke && apply({ stroke, showStroke: true })}
          />
        </fieldset>
      </Section>
    </>
  );
}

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
    void useLibraryStore.getState().setData(
      object.id,
      JSON.stringify({
        ...data,
        strokes: data.strokes.map((stroke) => ({ ...stroke, ...patch })),
      }),
    );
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
