import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  Bold,
  Italic,
  Maximize2,
} from "lucide-react";
import { ACTIVE } from "@/components/active";
import { Label } from "@/components/Label";
import { Section } from "@/components/Section";
import { Button } from "@/components/ui/button";
import ColorField from "@/modules/details/fields/ColorField";
import type { TextData, TextWrap } from "@/domain/canvas/annotations";
import { FIELDSET, type ApplyText } from "./annotationShared";

const on = (active: boolean) => (active ? ACTIVE : undefined);

const VERTICALS = [
  { value: "top", label: "Align top", Icon: AlignVerticalJustifyStart },
  { value: "middle", label: "Align middle", Icon: AlignVerticalJustifyCenter },
  { value: "bottom", label: "Align bottom", Icon: AlignVerticalJustifyEnd },
] as const;

const WRAPS: { value: TextWrap; label: string; hint: string }[] = [
  {
    value: "auto",
    label: "Auto",
    hint: "Wrap, splitting only very long words",
  },
  { value: "words", label: "Words", hint: "Never split a word" },
  { value: "none", label: "Off", hint: "Break lines only where you do" },
];

export function TypographySection({
  data,
  fitted,
  shown,
  apply,
  readOnly,
}: {
  data: TextData;
  fitted: number;
  shown: number;
  apply: ApplyText;
  readOnly: boolean;
}) {
  return (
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
          <span className="bg-border mx-1 h-5 w-px" />
          {VERTICALS.map(({ value, label, Icon }) => (
            <Button
              key={value}
              type="button"
              size="icon-sm"
              variant="outline"
              aria-label={label}
              title={label}
              aria-pressed={(data.valign ?? "top") === value}
              className={on((data.valign ?? "top") === value)}
              onClick={() => apply({ valign: value })}
            >
              <Icon className="size-3.5" />
            </Button>
          ))}
        </div>
        <div className="mb-3">
          <Label>Wrapping</Label>
          <div className="flex gap-1">
            {WRAPS.map(({ value, label, hint }) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant="outline"
                title={hint}
                aria-pressed={(data.wrap ?? "auto") === value}
                className={on((data.wrap ?? "auto") === value)}
                onClick={() => apply({ wrap: value })}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
        <ColorField
          label="Text color"
          value={data.color}
          fallback={data.color}
          onCommit={(color) => color && apply({ color })}
        />
      </fieldset>
    </Section>
  );
}
