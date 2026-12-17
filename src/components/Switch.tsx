/** An on/off switch. */
export function Switch({
  checked,
  onCheckedChange,
  label,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onCheckedChange(!checked)}
      className={`focus-visible:ring-ring relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent transition-colors focus-visible:ring-2 focus-visible:outline-none ${
        checked
          ? "bg-primary hover:ring-2 hover:ring-ring"
          : "bg-input hover:bg-accent hover:ring-2 hover:ring-ring"
      }`}
    >
      <span
        className={`bg-background pointer-events-none block size-4 rounded-full shadow transition-transform ${
          checked ? "translate-x-4" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}
