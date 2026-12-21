import { interpretHex } from "./hexEdit";

/** A hex field. Applies on Enter or when you click away; an empty field means the default. */
export function HexInput({
  value,
  onCommit,
}: {
  value: string | null;
  onCommit: (color: string | null) => void;
}) {
  function apply(input: HTMLInputElement) {
    const edit = interpretHex(input.value, value);
    if (edit.kind === "clear") {
      if (edit.commit) onCommit(null);
      return;
    }
    if (edit.kind === "revert") {
      input.value = value ?? "";
      return;
    }
    input.value = edit.hex;
    if (edit.commit) onCommit(edit.hex);
  }

  return (
    <input
      defaultValue={value ?? ""}
      placeholder="Default"
      spellCheck={false}
      aria-label="Hex color"
      className="bg-background h-7 min-w-0 flex-1 rounded-md border px-2 font-mono text-xs"
      onBlur={(event) => apply(event.currentTarget)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          event.currentTarget.value = value ?? "";
          event.currentTarget.blur();
        }
      }}
    />
  );
}
