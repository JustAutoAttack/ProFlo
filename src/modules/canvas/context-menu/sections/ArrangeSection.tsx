import { MenuItem } from "@/components/MenuItem";
import { useLibraryStore } from "@/stores/library/library";
import { Heading } from "../Heading";
import type { MenuContext } from "../menuModel";

export function ArrangeSection({ c }: { c: MenuContext }) {
  const { model, shortcut, run } = c;
  const { selected, canGroup, grouped, piled } = model;
  return (
    <>
      <Heading>Arrange</Heading>
      <MenuItem
        label="Bring to front"
        shortcut={shortcut("arrange.front")}
        onClick={run(
          () => void useLibraryStore.getState().restack(selected, true),
        )}
      />
      <MenuItem
        label="Send to back"
        shortcut={shortcut("arrange.back")}
        onClick={run(
          () => void useLibraryStore.getState().restack(selected, false),
        )}
      />
      {canGroup && (
        <MenuItem
          label="Group"
          shortcut={shortcut("organize.group")}
          onClick={run(() => void useLibraryStore.getState().group(selected))}
        />
      )}
      {grouped && (
        <MenuItem
          label={piled ? "Unstack" : "Ungroup"}
          shortcut={shortcut("organize.group")}
          onClick={run(() => void useLibraryStore.getState().ungroup(selected))}
        />
      )}
    </>
  );
}
