import { useState } from "react";
import { Button } from "@/components/ui/button";
import ShortcutCaptureDialog from "@/modules/personalization/shortcuts/ShortcutCaptureDialog";
import {
  CATEGORIES,
  DEFAULTS,
  DEFINITIONS,
  FIXED,
  formatCombo,
  type ShortcutId,
} from "@/domain/shortcuts/registry";
import { useShortcutStore } from "@/stores/ui/shortcuts";
import {
  UNLOCK_KEYS,
  unlockKeyName,
  type UnlockKey,
} from "@/domain/settings/settings";
import { useSettingsStore } from "@/stores/settings/settings";
import QuickSlotPicker from "../../quick-actions/QuickSlotPicker";
import RadialOptions from "../../quick-actions/RadialOptions";
import { settingProps } from "../matching";
import { useSettingsPage } from "../pageStore";

export function ShortcutsSection() {
  const bindings = useShortcutStore((state) => state.bindings);
  const query = useSettingsPage((state) => state.query);
  const unlockKey = useSettingsStore((state) => state.settings.zoomUnlockKey);
  const [editing, setEditing] = useState<ShortcutId | null>(null);
  const [notice, setNotice] = useState<{
    id: ShortcutId;
    text: string;
  } | null>(null);
  const anyChanged = DEFINITIONS.some(
    (def) => bindings[def.id] !== DEFAULTS[def.id],
  );

  function reset(id: ShortcutId) {
    const clash = useShortcutStore.getState().reset(id);
    setNotice(
      clash
        ? {
            id,
            text: `The default (${formatCombo(DEFAULTS[id])}) is already used by “${clash}”. Change that one first.`,
          }
        : null,
    );
  }

  return (
    <div className="space-y-6 pb-2">
      <p className="text-muted-foreground text-sm">
        Click a shortcut to change it.
      </p>

      {CATEGORIES.map((category) => (
        <section key={category} data-subsection>
          <h3 className="text-muted-foreground mb-1 text-xs font-medium tracking-wide uppercase">
            {category}
          </h3>
          {category === "Quick slots" && <RadialOptions />}
          <div className="divide-y">
            {DEFINITIONS.filter((def) => def.category === category).map(
              (def) => (
                <div
                  key={def.id}
                  className="py-1.5"
                  {...settingProps(
                    query,
                    def.label,
                    category,
                    "shortcut keyboard",
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm">{def.label}</span>
                    <div className="flex items-center gap-1">
                      {def.category === "Quick slots" && (
                        <QuickSlotPicker
                          slot={Number(def.id.replace("quick.slot", ""))}
                        />
                      )}
                      {bindings[def.id] !== DEFAULTS[def.id] && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => reset(def.id)}
                        >
                          Reset
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-w-24 font-mono"
                        onClick={() => {
                          setNotice(null);
                          setEditing(def.id);
                        }}
                      >
                        {formatCombo(bindings[def.id])}
                      </Button>
                    </div>
                  </div>
                  {notice?.id === def.id && (
                    <p role="alert" className="text-destructive mt-1 text-xs">
                      {notice.text}
                    </p>
                  )}
                </div>
              ),
            )}
          </div>
        </section>
      ))}

      <section data-subsection>
        <h3 className="text-muted-foreground mb-1 text-xs font-medium tracking-wide uppercase">
          Zoom
        </h3>
        <div
          className="flex items-center justify-between gap-3 py-1.5"
          {...settingProps(
            query,
            "Key to hold to leave a space by zooming out",
            "zoom unlock exit leave alt ctrl",
            "shortcut keyboard",
          )}
        >
          <span className="text-sm">
            Key to hold to leave a space by zooming out
          </span>
          <select
            aria-label="Key to hold to leave a space by zooming out"
            className="border-input bg-background h-8 rounded-md border px-2 text-sm"
            value={unlockKey}
            onChange={(event) =>
              useSettingsStore
                .getState()
                .update({ zoomUnlockKey: event.target.value as UnlockKey })
            }
          >
            {UNLOCK_KEYS.map((key) => (
              <option key={key} value={key}>
                {unlockKeyName(key)}
              </option>
            ))}
          </select>
        </div>
        <p className="text-muted-foreground mt-1 text-xs">
          Esc always leaves the space.
        </p>
      </section>

      <section data-subsection>
        <h3 className="text-muted-foreground mb-1 text-xs font-medium tracking-wide uppercase">
          Fixed
        </h3>
        <div className="divide-y">
          {FIXED.map((fixed) => (
            <div
              key={fixed.label}
              className="flex items-center justify-between gap-3 py-1.5"
              {...settingProps(query, fixed.label, "fixed shortcut keyboard")}
            >
              <span className="text-sm">{fixed.label}</span>
              <span className="text-muted-foreground font-mono text-xs">
                {fixed.display ??
                  fixed.combos.map((combo) => formatCombo(combo)).join(" or ")}
              </span>
            </div>
          ))}
        </div>
      </section>

      {anyChanged && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setNotice(null);
            useShortcutStore.getState().resetAll();
          }}
        >
          Reset all to defaults
        </Button>
      )}

      <ShortcutCaptureDialog id={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

export default ShortcutsSection;
