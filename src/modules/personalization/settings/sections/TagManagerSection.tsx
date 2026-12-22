import { useState } from "react";
import { ChevronRight, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LibraryObject, Tag } from "@/domain/library/library";
import { allTags, findTagByName, usageCount } from "@/domain/library/tags";
import { useLibraryStore } from "@/stores/library/library";
import { settingProps } from "../matching";
import { useSettingsPage } from "../pageStore";
import SettingRow from "../SettingRow";
import Subsection from "../Subsection";

const INPUT =
  "bg-background focus:ring-ring min-w-0 rounded border px-2 py-1.5 text-sm outline-none focus:ring-1";

/** The most items listed under one tag before the list says how many more there are. */
const MAX_LISTED = 100;

function CreateTag() {
  const tags = useLibraryStore((state) => state.tags);
  const [text, setText] = useState("");
  const name = text.trim();
  const exists = name !== "" && findTagByName(tags, name) !== undefined;

  async function create() {
    if (!name || exists) return;
    await useLibraryStore.getState().createTag(name);
    setText("");
  }

  return (
    <SettingRow
      title="New tag"
      description={
        exists
          ? "A tag with that name already exists."
          : "Tag names are unique, ignoring capital letters. A new tag is on nothing until you add it to an item in the Details panel."
      }
    >
      <div className="flex gap-2">
        <input
          className={`${INPUT} w-44`}
          value={text}
          placeholder="Tag name"
          aria-label="New tag name"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") void create();
            else if (event.key === "Escape") setText("");
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!name || exists}
          onClick={() => void create()}
        >
          Add
        </Button>
      </div>
    </SettingRow>
  );
}

function kindLabel(object: LibraryObject): string {
  return object.kind === "space" && object.project ? "project" : object.kind;
}

/** One tag: rename it, see what carries it, delete it. */
function TagRow({ tag }: { tag: Tag }) {
  const query = useSettingsPage((state) => state.query);
  const tagState = useLibraryStore((state) => state.tags);
  const objects = useLibraryStore((state) => state.library.objects);
  const [text, setText] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const uses = usageCount(tagState, tag.id);

  const carriers = open
    ? Object.values(tagState.links)
        .filter((link) => link.tag === tag.id)
        .map((link) => objects[link.object])
        .filter((object): object is LibraryObject => object !== undefined)
        .sort((a, b) => (a.title || "").localeCompare(b.title || ""))
    : [];

  async function commit() {
    const next = (text ?? tag.name).trim();
    if (next && next !== tag.name) {
      await useLibraryStore.getState().renameTag(tag.id, next);
    }
    // If the rename was refused the old name shows again
    setText(null);
  }

  return (
    <div
      {...settingProps(query, tag.name, "tag")}
      className="border-b py-2 last:border-b-0"
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground flex size-6 shrink-0 items-center justify-center rounded"
          aria-expanded={open}
          aria-label={`Show what carries ${tag.name}`}
          title="Show what carries this tag"
          onClick={() => setOpen((value) => !value)}
        >
          <ChevronRight
            className={`size-4 transition-transform ${open ? "rotate-90" : ""}`}
          />
        </button>
        <input
          className={`${INPUT} flex-1`}
          value={text ?? tag.name}
          aria-label={`Name of tag ${tag.name}`}
          onChange={(event) => setText(event.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            else if (event.key === "Escape") {
              setText(null);
              event.currentTarget.blur();
            }
          }}
        />
        <span className="text-muted-foreground w-20 shrink-0 text-right text-xs">
          {uses} {uses === 1 ? "item" : "items"}
        </span>
        <button
          type="button"
          className="text-muted-foreground hover:text-destructive flex size-7 shrink-0 items-center justify-center rounded"
          aria-label={`Delete tag ${tag.name}`}
          title="Delete this tag and take it off everything"
          onClick={() => void useLibraryStore.getState().deleteTag(tag.id)}
        >
          <Trash2 className="size-4" />
        </button>
      </div>
      {open && (
        <div className="mt-2 pl-8">
          {carriers.length === 0 ? (
            <p className="text-muted-foreground text-xs">
              Nothing carries this tag.
            </p>
          ) : (
            <ul className="space-y-0.5 text-sm">
              {carriers.slice(0, MAX_LISTED).map((object) => (
                <li key={object.id} className="flex items-baseline gap-2">
                  <span className="truncate">{object.title || "Untitled"}</span>
                  <span className="text-muted-foreground shrink-0 text-xs">
                    {kindLabel(object)}
                  </span>
                </li>
              ))}
              {carriers.length > MAX_LISTED && (
                <li className="text-muted-foreground text-xs">
                  and {carriers.length - MAX_LISTED} more
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** The tag manager: make, rename and delete tags, and see what carries each one. */
export default function TagManagerSection() {
  const tags = useLibraryStore((state) => state.tags);
  const list = allTags(tags);

  return (
    <div className="flex flex-col gap-8">
      <Subsection title="Create">
        <CreateTag />
      </Subsection>
      <Subsection title="All tags">
        {list.length === 0 && (
          <p className="text-muted-foreground text-sm">
            No tags exist yet. Add tags to spaces and images in the Details
            panel, or make one above.
          </p>
        )}
        {list.map((tag) => (
          <TagRow key={tag.id} tag={tag} />
        ))}
        <p className="text-muted-foreground text-xs">
          Renaming a tag renames it everywhere. Deleting one takes it off every
          item. Both can be undone.
        </p>
      </Subsection>
    </div>
  );
}
