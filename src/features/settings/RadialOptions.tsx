import { useEffect } from "react";
import { Switch } from "@/components/Switch";
import { Button } from "@/components/ui/button";
import { useShortcutLabel } from "@/features/shortcuts/store";
import { useRadialStore, type RadialSize } from "@/stores/radial";

const SIZES: { value: RadialSize; label: string }[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];

/** How the radial menu looks. The slots themselves are set below. */
export default function RadialOptions() {
  const hideEmpty = useRadialStore((state) => state.hideEmpty);
  const size = useRadialStore((state) => state.size);
  const trigger = useShortcutLabel("view.radialMenu");

  useEffect(() => {
    void useRadialStore.getState().load();
  }, []);

  return (
    <div className="mb-3 flex flex-col gap-3 rounded-md border p-3">
      <p className="text-muted-foreground text-sm">
        Hold <span className="font-mono">{trigger}</span>, move toward a slot
        and let go to run it. Slot 1 is at the top and they run clockwise.
        Change the trigger (a mouse button or a key) under View, “Quick slots
        radial menu”.
      </p>
      <div className="flex items-center justify-between gap-6">
        <div className="min-w-0">
          <h4 className="text-sm font-medium">Hide empty slots</h4>
          <p className="text-muted-foreground mt-1 text-sm">
            Only slots with an action show in the menu, spread evenly around the
            ring.
          </p>
        </div>
        <Switch
          checked={hideEmpty}
          label="Hide empty slots"
          onCheckedChange={(checked) =>
            useRadialStore.getState().setOption({ hideEmpty: checked })
          }
        />
      </div>
      <div className="flex items-center justify-between gap-6">
        <div className="min-w-0">
          <h4 className="text-sm font-medium">Slot size</h4>
          <p className="text-muted-foreground mt-1 text-sm">
            How big the slots are in the menu.
          </p>
        </div>
        <div
          role="group"
          aria-label="Slot size"
          className="bg-muted/30 flex items-center gap-0.5 rounded-lg border p-0.5"
        >
          {SIZES.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={size === option.value ? "secondary" : "ghost"}
              aria-pressed={size === option.value}
              className="h-8 px-3 hover:bg-transparent"
              onClick={() =>
                useRadialStore.getState().setOption({ size: option.value })
              }
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
