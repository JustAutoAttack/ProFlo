import { Button } from "@/components/ui/button";
import {
  copyDiagnostics,
  showLogs,
} from "@/features/app-behavior/lifecycle/actions";
import SettingRow from "../SettingRow";
import Subsection from "../Subsection";

export default function DiagnosticsSection() {
  return (
    <div className="flex flex-col gap-8">
      <Subsection title="Logs and diagnostics">
        <SettingRow
          title="Logs"
          description="Kept on this computer for 14 days. Nothing is sent anywhere."
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void showLogs()}
          >
            Open logs folder
          </Button>
        </SettingRow>
        <SettingRow
          title="Diagnostics"
          description="Copies the version, system, on/off settings and recent errors. It has no paths, names or library content."
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copyDiagnostics()}
          >
            Copy diagnostics
          </Button>
        </SettingRow>
      </Subsection>
    </div>
  );
}
