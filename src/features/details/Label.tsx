export function Label({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-muted-foreground mb-1 text-[11px] uppercase">
      {children}
    </div>
  );
}
