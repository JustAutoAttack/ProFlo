import { useRef } from "react";

/** An inline name field. Enter or clicking away keeps the name, Escape drops it. */
export default function NameInput({
  name,
  onDone,
}: {
  name: string;
  onDone: (name: string | null) => void;
}) {
  const done = useRef(false);
  function finish(value: string | null) {
    if (done.current) return;
    done.current = true;
    const next = value?.trim();
    onDone(next && next !== name ? next : null);
  }
  return (
    <input
      autoFocus
      defaultValue={name}
      aria-label="Name"
      className="border-primary w-full min-w-0 flex-1 border-b bg-transparent text-xs outline-none"
      onFocus={(event) => event.target.select()}
      onClick={(event) => event.stopPropagation()}
      onBlur={(event) => finish(event.target.value)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") finish(event.currentTarget.value);
        if (event.key === "Escape") finish(null);
      }}
    />
  );
}
