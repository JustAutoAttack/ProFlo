import { Button } from "@/components/ui/button";
import SettingRow from "../SettingRow";
import Subsection from "../Subsection";
import { useChangelogDialog } from "../../changelog/changelogStore";
import type { SectionProps } from "../types";

/** The app's profile. Updates are in the rail footer; logs and diagnostics have their own section. */
export default function AboutSection({ version }: SectionProps) {
  const showChangelog = useChangelogDialog((state) => state.show);
  return (
    <div className="flex flex-col gap-8">
      <Subsection title="ProFlo">
        <p className="text-muted-foreground text-sm">
          Ideas have room to grow.
        </p>
        <SettingRow
          title="Version"
          description="The version of ProFlo you are running."
          keywords="changelog release notes what's new"
        >
          <div className="flex items-center gap-3">
            <span className="text-sm select-text">{version || "…"}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={showChangelog}
            >
              Changelog
            </Button>
          </div>
        </SettingRow>
      </Subsection>
    </div>
  );
}
