import { useEffect } from "react";
import { Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSettingsPage } from "./pageStore";

/** The header button that opens Settings. Ctrl/Cmd+, opens it too. */
export default function SettingsButton() {
  const open = useSettingsPage((state) => state.open);
  const setOpen = useSettingsPage((state) => state.setOpen);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "," || event.altKey || event.shiftKey) return;
      if (!(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);

  return (
    <>
      <Button
        type="button"
        variant={open ? "secondary" : "ghost"}
        size="icon-sm"
        aria-label="Settings"
        title="Settings"
        onClick={() => setOpen(!open)}
      >
        <Settings className="size-4" />
      </Button>
    </>
  );
}
