import { Check as CheckIcon } from "lucide-react";

/** A checkbox drawn in the app's own colors. */
export function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className="mb-2 flex items-center gap-2 text-xs disabled:opacity-50"
      onClick={() => onChange(!checked)}
    >
      <span
        className={`flex size-4 items-center justify-center rounded border transition-colors ${
          checked
            ? "border-primary bg-primary text-primary-foreground"
            : "bg-background"
        }`}
      >
        {checked && <CheckIcon className="size-3" />}
      </span>
      {label}
    </button>
  );
}
