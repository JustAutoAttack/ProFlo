import { Check } from "@/components/Check";
import { Section } from "@/components/Section";
import ColorField from "@/features/workspaces/details/fields/ColorField";
import type { TextData } from "@/model/annotations";
import { FIELDSET, type ApplyText } from "./annotationShared";

export function TextBoxSection({
  data,
  apply,
  readOnly,
}: {
  data: TextData;
  apply: ApplyText;
  readOnly: boolean;
}) {
  return (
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
  );
}
