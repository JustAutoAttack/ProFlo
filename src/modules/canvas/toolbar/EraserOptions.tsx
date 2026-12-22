import { MAX_ERASER, MIN_ERASER, useEraserStore } from "@/stores/canvas/eraser";
import MenuShell from "./MenuShell";

export default function EraserOptions() {
  const { size, setSize } = useEraserStore();
  return (
    <MenuShell
      kind="eraser"
      title="Eraser"
      summary={<span className="text-muted-foreground">{size}px</span>}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Size</span>
          <span className="flex items-center gap-1">
            <input
              key={size}
              type="number"
              min={MIN_ERASER}
              max={MAX_ERASER}
              defaultValue={size}
              aria-label="Eraser size in pixels"
              className="bg-background h-6 w-14 rounded border px-1 text-right"
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              onBlur={(event) => {
                const typed = Number(event.currentTarget.value);
                if (Number.isFinite(typed)) setSize(typed);
                event.currentTarget.value = String(
                  useEraserStore.getState().size,
                );
              }}
            />
            px
          </span>
        </div>
        <input
          type="range"
          min={MIN_ERASER}
          max={MAX_ERASER}
          value={size}
          onChange={(event) => setSize(Number(event.target.value))}
          className="w-full"
        />
      </div>
      <div className="flex h-12 items-center justify-center">
        <span
          aria-hidden
          className="rounded-full border"
          style={{ width: Math.min(size, 44), height: Math.min(size, 44) }}
        />
      </div>
    </MenuShell>
  );
}
