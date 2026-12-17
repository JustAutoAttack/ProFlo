import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { create } from "zustand";

const useClosed = create<{
  closed: Record<string, boolean>;
  toggle: (id: string) => void;
}>()((set) => ({
  closed: {},
  toggle: (id) =>
    set((state) => ({ closed: { ...state.closed, [id]: !state.closed[id] } })),
}));

/** A titled group of fields that can be folded away. Stays folded while you change selection. */
export function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  const closed = useClosed((state) => Boolean(state.closed[id]));
  return (
    <section className="mb-4">
      <button
        type="button"
        aria-expanded={!closed}
        className="text-muted-foreground hover:text-foreground flex w-full items-center gap-1 border-b py-1 text-[11px] font-medium tracking-wide uppercase"
        onClick={() => useClosed.getState().toggle(id)}
      >
        <ChevronDown
          className={`size-3 transition-transform ${closed ? "-rotate-90" : ""}`}
        />
        {title}
      </button>
      {!closed && <div className="pt-2">{children}</div>}
    </section>
  );
}
