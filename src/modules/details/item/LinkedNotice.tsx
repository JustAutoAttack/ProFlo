import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  goToOriginal,
  goToPlacement,
} from "@/modules/navigation/linked/navigateActions";
import type { Placement } from "@/domain/library/library";
import { useLibraryStore } from "@/stores/library/library";
import type { Appearances, Library } from "./itemTypes";

export function LinkedNotice({
  library,
  placement,
  appearances,
  linked,
}: {
  library: Library;
  placement: Placement;
  appearances: Appearances;
  linked: boolean;
}) {
  return (
    <div
      className={`mb-4 rounded-md border p-2 text-xs ${
        linked ? "border-purple-500/50 bg-purple-500/10" : ""
      }`}
    >
      <div className="mb-1 flex items-center gap-1.5 font-medium">
        <Link2 className="size-3.5" />
        {linked
          ? "Linked item"
          : `Linked in ${appearances.length - 1} other place${appearances.length === 2 ? "" : "s"}`}
      </div>
      {linked && (
        <>
          <p className="text-muted-foreground mb-2">
            This is another appearance of an item whose content lives at the
            original. Its title and style can only be changed there. Position,
            size and rotation are still its own.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => goToOriginal(placement.id)}
          >
            Go to original
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="ml-2"
            title="Break the link. This becomes its own independent item."
            onClick={() =>
              void useLibraryStore.getState().makeOriginal([placement.id])
            }
          >
            Make original
          </Button>
        </>
      )}
      <ul className="mt-2 space-y-1">
        {appearances.map((other, i) => (
          <li key={other.id} className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate">
              {library.objects[other.space]?.title || "Home"}
              {i === 0 ? " (original)" : ""}
              {other.id === placement.id ? " · this one" : ""}
            </span>
            {other.id !== placement.id && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={() => goToPlacement(other.id)}
              >
                Show
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
