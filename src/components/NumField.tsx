import { useState } from "react";
import { parseDraft, show } from "@/lib/parseDraft";

/** A number you type into. The typed text is a draft that is dropped once the edit lands. */
export function NumField({
  label,
  tag,
  value,
  min,
  onCommit,
}: {
  label: string;
  tag?: string;
  value: number;
  min?: number;
  onCommit: (value: number) => void | Promise<void>;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    const typed = parseDraft(draft, value, min);
    if (typed === null) {
      setDraft(null);
      return;
    }
    void Promise.resolve(onCommit(typed)).then(() => setDraft(null));
  }

  return (
    <label className="flex items-center gap-1 text-sm">
      {tag && <span className="text-muted-foreground text-xs">{tag}</span>}
      <input
        aria-label={label}
        inputMode="decimal"
        value={draft ?? show(value)}
        className="bg-background w-14 rounded border px-1.5 py-0.5 text-right text-sm"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
    </label>
  );
}
