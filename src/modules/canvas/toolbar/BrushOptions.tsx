import { Plus } from "lucide-react";
import ColorCircle from "@/components/ColorCircle";
import { useBrushStore } from "@/stores/canvas/brush";
import BrushPresets from "./BrushPresets";
import MenuShell from "./MenuShell";

export default function BrushOptions() {
  const brush = useBrushStore();
  return (
    <MenuShell
      kind="brush"
      title="Brush"
      summary={
        <>
          <span
            aria-hidden
            className="size-3 rounded-full border"
            style={{ backgroundColor: brush.color }}
          />
          <span className="text-muted-foreground">{brush.size}px</span>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Size</span>
          <span className="flex items-center gap-1">
            <input
              key={brush.size}
              type="number"
              min={1}
              max={200}
              defaultValue={brush.size}
              aria-label="Brush size in pixels"
              className="bg-background h-6 w-14 rounded border px-1 text-right"
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              onBlur={(event) => {
                const typed = Math.round(Number(event.currentTarget.value));
                const size = typed >= 1 ? Math.min(200, typed) : brush.size;
                event.currentTarget.value = String(size);
                brush.setSize(size);
              }}
            />
            px
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={80}
          value={brush.size}
          onChange={(event) => brush.setSize(Number(event.target.value))}
          className="w-full"
        />
      </div>
      <div className="flex justify-center">
        <svg width={180} height={Math.max(24, brush.size + 8)}>
          <line
            x1={brush.size / 2 + 4}
            y1="50%"
            x2={176 - brush.size / 2}
            y2="50%"
            stroke={brush.color}
            strokeWidth={brush.size}
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className="flex flex-col gap-2">
        <div className="text-muted-foreground">Palette</div>
        <div className="flex flex-wrap items-center gap-1.5">
          {brush.palette.map((color) => (
            <button
              data-tool
              key={color}
              type="button"
              title="Click to use, right-click to remove"
              aria-label={`Use ${color}`}
              onClick={() => brush.setColor(color)}
              onContextMenu={(event) => {
                event.preventDefault();
                brush.removeColor(color);
              }}
              className={`size-5 rounded-full border ${
                brush.color.toLowerCase() === color.toLowerCase()
                  ? "ring-primary ring-2 ring-offset-1"
                  : ""
              }`}
              style={{ backgroundColor: color }}
            />
          ))}
          <button
            type="button"
            title="Add the current color to the palette"
            aria-label="Add color to palette"
            onClick={() => brush.addColor(brush.color)}
            className="text-muted-foreground flex size-5 items-center justify-center rounded-full border border-dashed"
          >
            <Plus className="size-3" />
          </button>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <ColorCircle
          label="Brush color"
          value={brush.color}
          onChange={brush.setColor}
        />
        <span className="text-muted-foreground">{brush.color}</span>
      </div>
      <BrushPresets />
    </MenuShell>
  );
}
