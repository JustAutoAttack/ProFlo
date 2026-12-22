import { X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useBrushStore } from "@/stores/canvas/brush";

/** Named brushes: a color and a size you can switch back to. */
export default function BrushPresets() {
  const { presets, color, size, savePreset, applyPreset, removePreset } =
    useBrushStore();
  const [name, setName] = useState("");
  const add = () => {
    savePreset(name);
    setName("");
  };
  return (
    <div className="border-t pt-3">
      <div className="text-muted-foreground mb-2">Brushes</div>
      <div className="max-h-32 overflow-y-auto">
        {presets.map((preset) => (
          <div key={preset.name} className="flex items-center gap-1">
            <button
              type="button"
              aria-pressed={preset.color === color && preset.size === size}
              className="flex min-w-0 flex-1 items-center gap-2 rounded px-1 py-1 text-left"
              onClick={() => applyPreset(preset.name)}
            >
              <span
                aria-hidden
                className="size-3 shrink-0 rounded-full border"
                style={{ backgroundColor: preset.color }}
              />
              <span className="min-w-0 flex-1 truncate">{preset.name}</span>
              <span>{preset.size}px</span>
            </button>
            <button
              type="button"
              aria-label={`Delete brush ${preset.name}`}
              title="Delete this brush"
              className="text-muted-foreground flex size-5 items-center justify-center rounded"
              onClick={() => removePreset(preset.name)}
            >
              <X className="size-3" />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-1 flex items-center gap-1">
        <input
          value={name}
          maxLength={40}
          placeholder="Name this brush"
          aria-label="Brush name"
          className="bg-background h-7 min-w-0 flex-1 rounded border px-2"
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter") add();
          }}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!name.trim()}
          onClick={add}
        >
          Save
        </Button>
      </div>
    </div>
  );
}
