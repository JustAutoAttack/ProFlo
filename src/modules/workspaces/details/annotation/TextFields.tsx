import { parseText, type TextData } from "@/model/annotations";
import type { Placement } from "@/model/library";
import { useLibraryStore } from "@/stores/library";
import { patchText, shownTextSize } from "./annotationEdits";
import type { Annotation } from "./annotationShared";
import { TextBoxSection } from "./TextBoxSection";
import { TypographySection } from "./TypographySection";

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
  const { fitted, shown } = shownTextSize(
    data,
    placement.rect.width,
    placement.rect.height,
  );
  const apply = (patch: Partial<TextData>) =>
    void useLibraryStore.getState().setData(object.id, patchText(data, patch));

  return (
    <>
      <TypographySection
        data={data}
        fitted={fitted}
        shown={shown}
        apply={apply}
        readOnly={readOnly}
      />
      <TextBoxSection data={data} apply={apply} readOnly={readOnly} />
    </>
  );
}
