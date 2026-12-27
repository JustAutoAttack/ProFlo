import {
  DOCUMENT_COLORS,
  parseDocumentStyle,
  type DocumentStyle,
} from "@/domain/content/documents";
import type { LibraryObject } from "@/domain/library/library";
import ColorField from "@/modules/details/fields/ColorField";
import { useLibraryStore } from "@/stores/library/library";

const FIELDS: { key: keyof DocumentStyle; label: string }[] = [
  { key: "fill", label: "Background color" },
  { key: "color", label: "Text color" },
  { key: "stroke", label: "Border color" },
];

export function DocumentColors({
  object,
  readOnly,
}: {
  object: Extract<LibraryObject, { kind: "document" }>;
  readOnly: boolean;
}) {
  const style = parseDocumentStyle(object.data);

  function apply(key: keyof DocumentStyle, color: string | null) {
    const next = { ...style };
    if (color) next[key] = color;
    else delete next[key];
    void useLibraryStore.getState().setData(object.id, JSON.stringify(next));
  }

  return (
    <fieldset
      disabled={readOnly}
      className="m-0 min-w-0 space-y-3 border-0 p-0"
    >
      {FIELDS.map(({ key, label }) => (
        <ColorField
          key={`${object.id}-${key}`}
          label={label}
          value={style[key] ?? null}
          fallback={DOCUMENT_COLORS[key]}
          onCommit={(color) => apply(key, color)}
        />
      ))}
    </fieldset>
  );
}
