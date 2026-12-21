import { HexColorPicker } from "react-colorful";
import { PRESETS } from "./colorPresets";
import { useCommitOnRelease } from "./useCommitOnRelease";

/** The picker. Dragging only changes what you see; the color is applied once, on release. */
export function ColorPicker({
  color,
  onCommit,
}: {
  color: string;
  onCommit: (color: string) => void;
}) {
  const { live, change } = useCommitOnRelease(color, onCommit);

  return (
    <div className="mt-2 space-y-2">
      <HexColorPicker
        color={live}
        onChange={change}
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
