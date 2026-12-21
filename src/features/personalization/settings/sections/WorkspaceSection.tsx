import { useEffect } from "react";
import { Switch } from "@/components/Switch";
import { Button } from "@/components/ui/button";
import { useFocusStore } from "@/stores/focus";
import { resetDockLayout } from "@/features/workspaces";
import { pushEvent } from "@/stores/feed";
import SavedLayouts from "../../../workspaces/layouts/SavedLayouts";
import SettingRow from "../SettingRow";
import Subsection from "../Subsection";

export default function WorkspaceSection() {
  const disableAccent = useFocusStore((state) => state.disableAccent);
  const disableNotices = useFocusStore((state) => state.disableNotices);
  const selectionColor = useFocusStore((state) => state.selectionColor);
  const plainSelectionColor = useFocusStore(
    (state) => state.plainSelectionColor,
  );

  useEffect(() => {
    void useFocusStore.getState().load();
  }, []);

  function reset() {
    const done = resetDockLayout();
    pushEvent(
      done ? "Layout reset" : "The layout could not be reset",
      done ? undefined : "error",
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <Subsection title="Layout">
        <SettingRow
          title="Reset default dock layout"
          description="Returns the docks to your default layout, or the app's own if you have not chosen one. Saved layouts are kept."
          keywords="panels docks reset arrangement"
        >
          <Button type="button" variant="outline" size="sm" onClick={reset}>
            Reset layout
          </Button>
        </SettingRow>
      </Subsection>
      <Subsection title="Saved layouts">
        <SavedLayouts />
      </Subsection>
      <Subsection title="Focus mode">
        <p className="text-muted-foreground text-sm">
          The Focus button in the header turns these off until you turn it off
          again. Nothing is deleted or changed, and it is off at every launch.
        </p>
        <SettingRow
          title="Turn off the custom accent"
          description="Controls and selection use the neutral look while focus mode is on."
          keywords="focus distraction color"
        >
          <Switch
            checked={disableAccent}
            label="Turn off the custom accent in focus mode"
            onCheckedChange={(checked) =>
              useFocusStore.getState().setOption({ disableAccent: checked })
            }
          />
        </SettingRow>
        <SettingRow
          title="Selection color"
          description="The color selections use while focus mode or Plain colors has the accent off. System uses your computer's accent color."
          keywords="focus plain colors selection outline border blue system"
        >
          <div className="flex gap-1">
            {(["blue", "system"] as const).map((choice) => (
              <Button
                key={choice}
                type="button"
                size="sm"
                variant={selectionColor === choice ? "secondary" : "outline"}
                aria-pressed={selectionColor === choice}
                onClick={() =>
                  useFocusStore.getState().setOption({ selectionColor: choice })
                }
              >
                {choice === "blue" ? "Blue" : "System"}
              </Button>
            ))}
          </div>
        </SettingRow>
        <SettingRow
          title="Hide notices"
          description="Event notices are hidden while focus mode is on. Errors always show."
          keywords="focus distraction notifications events"
        >
          <Switch
            checked={disableNotices}
            label="Hide notices in focus mode"
            onCheckedChange={(checked) =>
              useFocusStore.getState().setOption({ disableNotices: checked })
            }
          />
        </SettingRow>
      </Subsection>
      <Subsection title="Plain colors">
        <SettingRow
          title="Selection color"
          description="The color selections use while Plain colors is on. System uses your computer's accent color."
          keywords="plain colors selection outline border blue system"
        >
          <div className="flex gap-1">
            {(["blue", "system"] as const).map((choice) => (
              <Button
                key={choice}
                type="button"
                size="sm"
                variant={
                  plainSelectionColor === choice ? "secondary" : "outline"
                }
                aria-pressed={plainSelectionColor === choice}
                onClick={() =>
                  useFocusStore
                    .getState()
                    .setOption({ plainSelectionColor: choice })
                }
              >
                {choice === "blue" ? "Blue" : "System"}
              </Button>
            ))}
          </div>
        </SettingRow>
      </Subsection>
    </div>
  );
}
