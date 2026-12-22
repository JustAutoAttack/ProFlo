import { Braces, ChevronRight } from "lucide-react";
import { useSessionStore } from "@/stores/canvas/session";

/** Tucked away at the bottom: the raw values that are handy while building the app. */
export function Developer({ rows }: { rows: [string, string][] }) {
  const open = useSessionStore((state) => state.current.developerOpen);
  return (
    <div className="mt-6 border-t pt-3">
      <button
        type="button"
        aria-expanded={open}
        className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 text-[11px]"
        onClick={() => useSessionStore.getState().setDeveloperOpen(!open)}
      >
        <Braces className="size-3.5" />
        For developers
        <ChevronRight
          className={`size-3 transition-transform ${open ? "rotate-90" : ""}`}
        />
      </button>
      {open && (
        <dl className="mt-2 space-y-1 font-mono text-[11px]">
          {rows.map(([name, value]) => (
            <div key={name} className="flex justify-between gap-3">
              <dt className="text-muted-foreground shrink-0">{name}</dt>
              <dd className="min-w-0 text-right break-all">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
