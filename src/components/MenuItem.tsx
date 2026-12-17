export function MenuItem({
  label,
  shortcut,
  disabled,
  onClick,
}: {
  label: string;
  /** The key combination, shown at the right edge. */
  shortcut?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className="hover:bg-accent flex w-full items-center justify-between gap-6 rounded px-2 py-1 text-left disabled:opacity-40 disabled:hover:bg-transparent"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      <span>{label}</span>
      {shortcut && (
        <span className="text-muted-foreground text-xs whitespace-nowrap">
          {shortcut}
        </span>
      )}
    </button>
  );
}
