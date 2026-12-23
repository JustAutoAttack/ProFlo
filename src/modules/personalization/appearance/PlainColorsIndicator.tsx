import { Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePlainColorsStore } from "@/stores/settings/plainColors";

/** Shown in the header while Plain colors is on. Click to bring your colors back. */
export default function PlainColorsIndicator() {
  const on = usePlainColorsStore((state) => state.on);
  if (!on) return null;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-7 gap-1.5 px-2 text-xs"
      title="Show your colors again"
      onClick={() => usePlainColorsStore.getState().set(false)}
    >
      <Palette className="size-3.5" />
      Plain colors
    </Button>
  );
}
