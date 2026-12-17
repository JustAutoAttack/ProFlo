import { useEffect, useRef, useState } from "react";
import { HexColorPicker } from "react-colorful";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { normalizeHex } from "@/model/color";

const PRESETS = [
  "#ffffff",
  "#f4f1ea",
  "#e5e7eb",
  "#9ca3af",
  "#374151",
  "#111827",
  "#dbeafe",
  "#dcfce7",
  "#fef3c7",
  "#fee2e2",
];

type Props = {
  label: string;
  /** The chosen color, or null for the default look. */
  value: string | null;
  /** What the default looks like, so the swatch and picker have somewhere to start. */
  fallback: string;
  onCommit: (color: string | null) => void;
};

/** A hex field. Applies on Enter or when you click away; an empty field means the default. */
function HexInput({
  value,
  onCommit,
}: {
  value: string | null;
  onCommit: (color: string | null) => void;
}) {
  function apply(input: HTMLInputElement) {
    const text = input.value.trim();
    if (text === "") {
      if (value !== null) onCommit(null);
      return;
    }
    const hex = normalizeHex(text);
    if (!hex) {
      input.value = value ?? ""; // not a color: put back what was there
      return;
    }
    input.value = hex;
    if (hex !== value) onCommit(hex);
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

/**
 * The picker. Dragging only changes what you see: the color is applied once, when you let go,
 * so a drag is a single undo step.
 */
function Picker({
  color,
  onCommit,
}: {
  color: string;
  onCommit: (color: string) => void;
}) {
  const [live, setLive] = useState(color);
  const draft = useRef(color);
  const committed = useRef(color);
  const commitRef = useRef(onCommit);

  useEffect(() => {
    commitRef.current = onCommit;
  });

  useEffect(() => {
    function finish() {
      if (draft.current === committed.current) return;
      committed.current = draft.current;
      commitRef.current(draft.current);
    }
    window.addEventListener("pointerup", finish);
    window.addEventListener("keyup", finish);
    return () => {
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("keyup", finish);
    };
  }, []);

  return (
    <div className="mt-2 space-y-2">
      <HexColorPicker
        color={live}
        onChange={(next) => {
          draft.current = next;
          setLive(next);
        }}
        className="[&_.react-colorful]:h-32 [&_.react-colorful]:w-full"
      />
      <div className="flex flex-wrap gap-1">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-label={preset}
            title={preset}
            className="size-5 rounded-full border"
            style={{ backgroundColor: preset }}
            onClick={() => onCommit(preset)}
          />
        ))}
      </div>
    </div>
  );
}

export default function ColorField({
  label,
  value,
  fallback,
  onCommit,
}: Props) {
  const [open, setOpen] = useState(false);
  const shown = value ?? fallback;

  return (
    <div className="mb-3">
      <div className="text-muted-foreground mb-1 text-[11px] uppercase">
        {label}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`${label} color picker`}
          aria-expanded={open}
          className="size-7 shrink-0 rounded-full border"
          style={{ backgroundColor: shown }}
          onClick={() => setOpen((current) => !current)}
        />
        <HexInput key={value ?? "default"} value={value} onCommit={onCommit} />
        {value !== null && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Reset ${label.toLowerCase()} to default`}
            title="Use the default"
            className="hover:bg-destructive/10 hover:text-destructive"
            onClick={() => onCommit(null)}
          >
            <X className="size-3.5" />
          </Button>
        )}
      </div>
      {open && <Picker key={shown} color={shown} onCommit={onCommit} />}
    </div>
  );
}
