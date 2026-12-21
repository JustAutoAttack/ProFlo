import { ListTree } from "lucide-react";
import { Button } from "@/components/ui/button";
import { expandToSelection } from "./treeActions";

/** Opens the tree down to whatever is selected. Sits above the tree in the Library. */
export default function ExpandToSelection() {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-7 shrink-0 gap-1.5 px-2 text-xs"
      title="Show selection in the tree"
      onClick={expandToSelection}
    >
      <ListTree className="size-4" />
      Show selection
    </Button>
  );
}
