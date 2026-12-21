import type { SpaceItem } from "@/features/workspaces/details/item/itemTypes";
import { useLibraryStore } from "@/stores/library";

export function HideInTreeToggle({ space }: { space: SpaceItem }) {
  return (
    <label
      className="mt-3 flex items-center gap-2 text-xs"
      title="Leave what is inside this space out of the tree. The space itself stays listed."
    >
      <input
        type="checkbox"
        checked={Boolean(space.hideInTree)}
        onChange={(event) =>
          void useLibraryStore
            .getState()
            .setHideInTree(space.id, event.target.checked)
        }
      />
      Hide contents in tree
    </label>
  );
}
