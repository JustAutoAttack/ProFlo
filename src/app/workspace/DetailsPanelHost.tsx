import DetailsPanel from "@/features/workspaces/details/DetailsPanel";

/** Docks the Details panel. */
export default function DetailsPanelHost() {
  return (
    <aside className="h-full overflow-y-auto bg-sidebar p-3 text-sm text-sidebar-foreground">
      <DetailsPanel />
    </aside>
  );
}
