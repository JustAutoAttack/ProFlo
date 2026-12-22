import { Columns3, LayoutGrid, Rows3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { arrangeSelection } from "@/modules/organization/auto-layout/arrangeSelection";
import type { LayoutMode } from "@/modules/organization/auto-layout/autoLayout";
import { useSelectionStore } from "@/stores/canvas/selection";

const MODES: { id: LayoutMode; label: string; icon: React.ReactNode }[] = [
  { id: "grid", label: "Grid", icon: <LayoutGrid className="size-4" /> },
  { id: "row", label: "Row", icon: <Rows3 className="size-4" /> },
  { id: "column", label: "Column", icon: <Columns3 className="size-4" /> },
];

/** Layout actions for the selection. Only shown when more than one item is selected. */
export default function ArrangePanel() {
  const count = useSelectionStore((state) => state.selected.length);
  if (count < 2) return null;
  return (
    <div
      data-tool
      role="group"
      aria-label="Arrange selection"
      className="bg-popover flex flex-col gap-0.5 rounded-lg border p-0.5 shadow-sm"
    >
      {MODES.map((mode) => (
        <Button
          key={mode.id}
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={mode.label}
          title={`Arrange as ${mode.label.toLowerCase()}`}
          onClick={() => arrangeSelection(mode.id)}
        >
          {mode.icon}
        </Button>
      ))}
    </div>
  );
}
