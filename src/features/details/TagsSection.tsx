import { useState } from "react";
import { Trash2, X } from "lucide-react";
import type { LibraryObject, Tag } from "@/model/library";
import { allTags, findTagByName, tagsOf, usageCount } from "@/model/tags";
import { useLibraryStore } from "@/stores/library";

const INPUT =
  "bg-background min-w-0 flex-1 rounded border px-1.5 py-0.5 text-xs outline-none focus:ring-1 focus:ring-ring";

/** One row of the tag manager: the name is editable, and renaming it renames it everywhere. */
function TagRow({ tag, uses }: { tag: Tag; uses: number }) {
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

/** The tags on a space or image, and a way to add more. Tags belong to the object. */
export function TagsSection({ object }: { object: LibraryObject }) {
  const tags = useLibraryStore((state) => state.tags);
  const [text, setText] = useState("");
  const [managing, setManaging] = useState(false);

  const onThis = tagsOf(tags, object.id);
  const everything = allTags(tags);
  const have = new Set(onThis.map((tag) => tag.id));
  const typed = text.trim().toLowerCase();
  const suggestions = everything
    .filter(
      (tag) => !have.has(tag.id) && tag.name.toLowerCase().includes(typed),
    )
    .slice(0, 8);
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
