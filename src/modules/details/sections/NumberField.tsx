import { useState } from "react";
import { parsePercent } from "./cropMath";

export function NumberField({
  label,
  value,
  min,
  max,
  suffix,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix: string;
  onCommit: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));

  function commit() {
    const next = parsePercent(text, min, max);
    if (next === null) {
      setText(String(value));
      return;
    }
    setText(String(next));
    if (next !== value) onCommit(next);
  }

  return (
    <label className="flex items-center gap-1.5 text-xs">
      <span className="text-muted-foreground w-12">{label}</span>
      <input
        type="text"
        inputMode="decimal"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            setText(String(value));
            event.currentTarget.blur();
          }
        }}
        className="bg-background w-16 rounded border px-1.5 py-1 text-sm"
      />
      <span className="text-muted-foreground">{suffix}</span>
    </label>
  );
}
