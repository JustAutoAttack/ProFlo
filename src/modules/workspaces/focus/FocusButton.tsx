import { useEffect } from "react";
import { Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFocusStore } from "@/stores/ui/focus";

/** The header's focus mode toggle. Always available. Its options are in Settings > Workspace. */
export default function FocusButton() {
  const on = useFocusStore((state) => state.on);
  const neutral = useFocusStore((state) => state.on && state.disableAccent);

  // The CTA color is set by a style the icon sampler injects, so focus mode marks the root
  // and a CSS rule with higher specificity turns the CTA neutral
  useEffect(() => {
    const root = document.documentElement;
    if (neutral) root.setAttribute("data-focus-neutral", "");
    else root.removeAttribute("data-focus-neutral");
    return () => root.removeAttribute("data-focus-neutral");
  }, [neutral]);

  useEffect(() => {
    void useFocusStore.getState().load();
  }, []);

  return (
    <Button
      type="button"
      variant={on ? "secondary" : "ghost"}
      size="icon-sm"
      aria-label="Focus mode"
      aria-pressed={on}
      title={on ? "Focus mode: on (click to turn off)" : "Focus mode: off"}
      onClick={() => useFocusStore.getState().toggle()}
    >
      <Target className={`size-3.5 ${on ? "" : "text-muted-foreground"}`} />
    </Button>
  );
}
