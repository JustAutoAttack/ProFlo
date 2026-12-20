import type { ReactNode } from "react";

export function Heading({ children }: { children: ReactNode }) {
  return (
    <div className="text-muted-foreground px-2 pt-1 pb-0.5 text-[11px]">
      {children}
    </div>
  );
}
