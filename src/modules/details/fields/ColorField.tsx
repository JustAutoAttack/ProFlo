import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "./ColorPicker";
import { HexInput } from "./HexInput";

type Props = {
  label: string;
  /** The chosen color, or null for the default look. */
  value: string | null;
  /** What the default looks like, so the swatch and picker have somewhere to start. */
  fallback: string;
  onCommit: (color: string | null) => void;
};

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
      {open && <ColorPicker key={shown} color={shown} onCommit={onCommit} />}
    </div>
  );
}
