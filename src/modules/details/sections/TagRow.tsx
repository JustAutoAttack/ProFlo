import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { Tag } from "@/domain/library/library";
import { useLibraryStore } from "@/stores/library/library";
import { INPUT } from "./tagStyles";

/** One row of the tag manager: the name is editable, and renaming it renames it everywhere. */
export function TagRow({ tag, uses }: { tag: Tag; uses: number }) {
  const [name, setName] = useState(tag.name);

  async function commit() {
    const next = name.trim();

    if (!next || next === tag.name) {
      setName(tag.name);
      return;
    }

    await useLibraryStore.getState().renameTag(tag.id, next);

    // If it was refused, show the name it still has
    const current = useLibraryStore.getState().tags.tags[tag.id];
    setName(current?.name ?? tag.name);
  }

  return (
    <div className="flex items-center gap-1.5">
      <input
        className={INPUT}
        value={name}
        aria-label={`Name of tag ${tag.name}`}
        onChange={(event) => setName(event.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          else if (event.key === "Escape") setName(tag.name);
        }}
      />
      <span
        className="text-muted-foreground w-6 shrink-0 text-right text-[11px]"
        title={`On ${uses} item${uses === 1 ? "" : "s"}`}
      >
        {uses}
      </span>
      <button
        type="button"
        className="text-muted-foreground hover:text-destructive flex size-5 shrink-0 items-center justify-center rounded"
        aria-label={`Delete tag ${tag.name}`}
        title="Delete this tag and take it off everything"
        onClick={() => void useLibraryStore.getState().deleteTag(tag.id)}
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}
