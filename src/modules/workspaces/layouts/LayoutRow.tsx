import { Check, Save, Star, Trash2 } from "lucide-react";

const ICON_BUTTON =
  "text-muted-foreground hover:bg-background hover:text-foreground flex size-6 shrink-0 items-center justify-center rounded";

interface LayoutRowProps {
  name: string;
  isCurrent: boolean;
  /** The dock differs from the current layout. */
  unsaved: boolean;
  isPreferred: boolean;
  onApply: () => void;
  onSave: () => void;
  onTogglePreferred: () => void;
  onRemove: () => void;
}

/** One saved layout in the Layouts menu: switch to it, save over it, star it, delete it. */
export default function LayoutRow({
  name,
  isCurrent,
  unsaved,
  isPreferred,
  onApply,
  onSave,
  onTogglePreferred,
  onRemove,
}: LayoutRowProps) {
  return (
    <div className="hover:bg-accent flex items-center gap-0.5 rounded px-1">
      {isCurrent && unsaved ? (
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label={`Save changes to ${name}`}
          title="Save your changes to this layout"
          onClick={onSave}
        >
          <Save className="size-3.5" />
        </button>
      ) : (
        <span aria-hidden className="size-6 shrink-0" />
      )}
      <button
        type="button"
        role="menuitem"
        className="flex min-w-0 flex-1 items-center gap-2 px-1 py-1.5 text-left"
        onClick={onApply}
      >
        <span className="flex size-4 shrink-0 items-center justify-center">
          {isCurrent && <Check className="size-3.5" />}
        </span>
        <span className="min-w-0 flex-1 truncate">{name}</span>
      </button>
      <button
        type="button"
        className={`${ICON_BUTTON} ${isPreferred ? "!text-[var(--dock-accent)]" : ""}`}
        aria-label={`Use ${name} as the default layout`}
        title={
          isPreferred
            ? "Default layout. Click to go back to the app's default"
            : "Make this the layout Reset layout returns to"
        }
        onClick={onTogglePreferred}
      >
        <Star className={`size-3.5 ${isPreferred ? "fill-current" : ""}`} />
      </button>
      <button
        type="button"
        className={ICON_BUTTON}
        aria-label={`Delete layout ${name}`}
        title="Delete this layout"
        onClick={onRemove}
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}
