import { useState } from "react";
import { X } from "lucide-react";
import type { LibraryObject } from "@/domain/library/library";
import {
  allTags,
  findTagByName,
  tagsOf,
  usageCount,
} from "@/domain/library/tags";
import { useLibraryStore } from "@/stores/library/library";
import { suggestTags } from "./suggestTags";
import { INPUT } from "./tagStyles";
import { TagRow } from "./TagRow";

/** The tags on a space or image, and a way to add more. Tags belong to the object. */
export function TagsSection({ object }: { object: LibraryObject }) {
  const tags = useLibraryStore((state) => state.tags);
  const [text, setText] = useState("");
  const [managing, setManaging] = useState(false);

  const onThis = tagsOf(tags, object.id);
  const everything = allTags(tags);
  const typed = text.trim().toLowerCase();
  const suggestions = suggestTags(everything, onThis, text);
  const exact = findTagByName(tags, text);

  function add(name: string) {
    const clean = name.trim();
    if (!clean) return;
    setText("");
    void useLibraryStore.getState().addTag(clean, [object.id]);
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1">
        {onThis.length === 0 && (
          <span className="text-muted-foreground text-xs">No tags yet.</span>
        )}
        {onThis.map((tag) => (
          <span
            key={tag.id}
            className="inline-flex items-center gap-1 rounded-full border py-0.5 pr-1 pl-2 text-xs"
          >
            {tag.name}
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground flex size-4 items-center justify-center rounded-full"
              aria-label={`Remove tag ${tag.name}`}
              title="Remove this tag from here"
              onClick={() =>
                void useLibraryStore.getState().removeTag(tag.id, [object.id])
              }
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
      </div>

      <input
        className={`${INPUT} w-full`}
        value={text}
        placeholder="Add a tag…"
        aria-label="Add a tag"
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") add(text);
          else if (event.key === "Escape") setText("");
        }}
      />
      {typed && (
        <p className="text-muted-foreground mt-1 text-[11px]">
          {exact ? "Enter adds this tag." : "Enter creates a new tag."}
        </p>
      )}
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {suggestions.map((tag) => (
            <button
              key={tag.id}
              type="button"
              className="hover:bg-accent text-muted-foreground hover:text-foreground rounded-full border border-dashed px-2 py-0.5 text-xs"
              title="Add this tag"
              onClick={() => add(tag.name)}
            >
              + {tag.name}
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        className="text-muted-foreground hover:text-foreground mt-3 text-[11px] underline"
        aria-expanded={managing}
        onClick={() => setManaging((value) => !value)}
      >
        {managing ? "Hide all tags" : "Manage all tags"}
      </button>
      {managing && (
        <div className="mt-2 space-y-1.5">
          {everything.length === 0 && (
            <p className="text-muted-foreground text-xs">No tags exist yet.</p>
          )}
          {everything.map((tag) => (
            <TagRow key={tag.id} tag={tag} uses={usageCount(tags, tag.id)} />
          ))}
          <p className="text-muted-foreground text-[11px]">
            Renaming a tag renames it everywhere. Deleting one takes it off
            every item. Both can be undone.
          </p>
        </div>
      )}
    </div>
  );
}
