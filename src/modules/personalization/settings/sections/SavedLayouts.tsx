import { useState } from "react";
import { Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_NAME, useLayoutsStore } from "@/modules/workspaces";
import { useConfirmStore } from "@/stores/ui/confirm";
import { pushEvent } from "@/stores/ui/feed";
import SettingRow from "@/modules/personalization/settings/SettingRow";

const KEYWORDS = "layout saved default star rename delete panels docks";

function LayoutRow({ name }: { name: string }) {
  const isDefault = useLayoutsStore((state) => state.preferred === name);
  const [draft, setDraft] = useState<string | null>(null);

  function rename() {
    if (draft === null) return;
    if (useLayoutsStore.getState().rename(name, draft)) setDraft(null);
    else pushEvent("That layout name is empty or already used", "error");
  }

  return (
    <SettingRow
      title={name}
      description={isDefault ? "Default layout" : "Saved layout"}
      keywords={KEYWORDS}
    >
      {draft === null ? (
        <div className="flex items-center gap-1">
          <button
            type="button"
            data-default-star="menu"
            className={`text-muted-foreground hover:bg-background hover:text-foreground flex size-6 shrink-0 items-center justify-center rounded ${
              isDefault ? "!text-[var(--dock-accent)]" : ""
            }`}
            aria-label={`Use ${name} as the default layout`}
            title={
              isDefault
                ? "Default layout. Click to go back to the app's default"
                : "Make this the layout Reset layout returns to"
            }
            onClick={() =>
              useLayoutsStore.getState().setPreferred(isDefault ? null : name)
            }
          >
            <Star className={`size-3.5 ${isDefault ? "fill-current" : ""}`} />
          </button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDraft(name)}
          >
            Rename
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete layout ${name}`}
            title="Delete this layout"
            onClick={() =>
              useConfirmStore.getState().ask({
                title: `Delete layout “${name}”?`,
                description: "The panels you have open now are not affected.",
                confirmLabel: "Delete",
                destructive: true,
                onConfirm: () => useLayoutsStore.getState().remove(name),
              })
            }
          >
            <Trash2 />
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          <input
            autoFocus
            value={draft}
            maxLength={MAX_NAME}
            aria-label="Layout name"
            className="bg-background h-7 w-40 rounded border px-2 text-sm"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") rename();
              if (event.key === "Escape") setDraft(null);
            }}
          />
          <Button type="button" size="sm" variant="outline" onClick={rename}>
            Save
          </Button>
        </div>
      )}
    </SettingRow>
  );
}

/** Settings > Workspace: the saved layouts. New ones are saved from the header's Layouts menu. */
export default function SavedLayouts() {
  const layouts = useLayoutsStore((state) => state.layouts);
  const names = Object.keys(layouts).sort((a, b) => a.localeCompare(b));
  if (names.length === 0) {
    return (
      <SettingRow
        title="No saved layouts"
        description="Save one from the Layouts button in a project."
        keywords={KEYWORDS}
      >
        <span />
      </SettingRow>
    );
  }
  return (
    <>
      {names.map((name) => (
        <LayoutRow key={name} name={name} />
      ))}
    </>
  );
}
