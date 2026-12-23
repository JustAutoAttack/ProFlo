import { Switch } from "@/components/Switch";
import {
  NOTICE_KINDS,
  NOTICE_LABELS,
  type ToggleNoticeKind,
} from "@/domain/settings/notices";
import { useSettingsStore } from "@/stores/settings/settings";
import SettingRow from "../SettingRow";
import Subsection from "../Subsection";

export default function NoticesSection() {
  const show = useSettingsStore((state) => state.settings.showNotices);
  const hidden = useSettingsStore((state) => state.settings.hiddenNotices);

  function setKind(kind: ToggleNoticeKind, on: boolean) {
    useSettingsStore.getState().update({
      hiddenNotices: on
        ? hidden.filter((other) => other !== kind)
        : [...hidden, kind],
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <Subsection title="Notices">
        <SettingRow
          title="Show notices"
          description="The small messages at the bottom right. Errors always show, whatever you choose here."
        >
          <Switch
            checked={show}
            label="Show notices"
            onCheckedChange={(checked) =>
              useSettingsStore.getState().update({ showNotices: checked })
            }
          />
        </SettingRow>
      </Subsection>
      {show && (
        <Subsection title="By kind">
          {NOTICE_KINDS.map((kind) => (
            <SettingRow
              key={kind}
              title={NOTICE_LABELS[kind].title}
              description={NOTICE_LABELS[kind].description}
            >
              <Switch
                checked={!hidden.includes(kind)}
                label={NOTICE_LABELS[kind].title}
                onCheckedChange={(checked) => setKind(kind, checked)}
              />
            </SettingRow>
          ))}
        </Subsection>
      )}
    </div>
  );
}
