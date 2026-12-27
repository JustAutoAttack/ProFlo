import { useEffect, useState } from "react";
import { Switch } from "@/components/Switch";
import { Button } from "@/components/ui/button";
import { applyRunOnStartup } from "@/modules/app-behavior/lifecycle/actions";
import { getDataFolder, openDataFolder } from "@/ipc/app";
import { useSettingsStore } from "@/stores/settings/settings";
import SettingRow from "../SettingRow";
import Subsection from "../Subsection";

export default function GeneralSection() {
  const settings = useSettingsStore((state) => state.settings);
  const [folder, setFolder] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDataFolder()
      .then(setFolder)
      .catch((reason) => setError(String(reason)));
  }, []);

  async function toggleStartup(enabled: boolean) {
    if (await applyRunOnStartup(enabled)) {
      useSettingsStore.getState().update({ runOnStartup: enabled });
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <Subsection title="Behavior">
        <SettingRow
          title="Confirm before deleting spaces"
          description="Ask first when a space that holds items is deleted. Deleted items always go to the Trash, and delete can be undone."
        >
          <Switch
            checked={settings.confirmDelete}
            label="Confirm before deleting spaces"
            onCheckedChange={(checked) =>
              useSettingsStore.getState().update({ confirmDelete: checked })
            }
          />
        </SettingRow>
        <SettingRow
          title="Keep running in the tray"
          description="Hides ProFlo instead of quitting, so auto-save keeps running. Quit from the tray icon."
        >
          <Switch
            checked={settings.closeToTray}
            label="Keep running in the tray"
            onCheckedChange={(checked) =>
              useSettingsStore.getState().update({ closeToTray: checked })
            }
          />
        </SettingRow>
        <SettingRow
          title="Close all windows with the main window"
          description="Off: every window is its own window, and ProFlo is only asked to close when the last one closes. On: closing the main window closes the rest too. This setting stays on this computer."
          keywords="windows close main multiple"
        >
          <Switch
            checked={settings.closeWindowsTogether}
            label="Close all windows with the main window"
            onCheckedChange={(checked) =>
              useSettingsStore
                .getState()
                .update({ closeWindowsTogether: checked })
            }
          />
        </SettingRow>
        <SettingRow
          title="Start when I sign in"
          description="Starts hidden in the tray if the tray is on, otherwise opens the window. This setting stays on this computer."
        >
          <Switch
            checked={settings.runOnStartup}
            label="Start when I sign in"
            onCheckedChange={(checked) => void toggleStartup(checked)}
          />
        </SettingRow>
      </Subsection>
      <Subsection title="Updates">
        <SettingRow
          title="Check for updates automatically"
          description="A small request that names the latest version. It sends no library content or personal information."
        >
          <Switch
            checked={settings.checkForUpdates}
            label="Check for updates automatically"
            onCheckedChange={(checked) =>
              useSettingsStore.getState().update({ checkForUpdates: checked })
            }
          />
        </SettingRow>
        {settings.checkForUpdates && (
          <SettingRow
            title="Notify me about updates"
            description="A system notification when an update is found while no window is open. Off: the status bar still shows it."
          >
            <Switch
              checked={settings.updateNotifications}
              label="Notify me about updates"
              onCheckedChange={(checked) =>
                useSettingsStore
                  .getState()
                  .update({ updateNotifications: checked })
              }
            />
          </SettingRow>
        )}
      </Subsection>
      <Subsection title="Data">
        <SettingRow title="Data folder" description="Your library and images.">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setError(null);
              openDataFolder().catch((reason) => setError(String(reason)));
            }}
          >
            Open folder
          </Button>
        </SettingRow>
        <p className="text-muted-foreground text-xs break-all select-text">
          {error ?? folder}
        </p>
      </Subsection>
    </div>
  );
}
