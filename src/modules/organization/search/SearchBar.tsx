import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FILTER_KINDS, type FilterKind } from "@/domain/library/filter";
import { allTags } from "@/domain/library/tags";
import { useFilterResult, useFilterStore } from "@/stores/library/filter";
import { useLibraryStore } from "@/stores/library/library";
import { useSettingsStore } from "@/stores/settings/settings";

const KIND_LABELS: Record<FilterKind, string> = {
  space: "Spaces",
  image: "Images",
  document: "Documents",
  text: "Text",
  drawing: "Drawings",
  shape: "Shapes",
  comment: "Comments",
};

export const SEARCH_INPUT_ID = "proflo-search";

/** The sub-header under the main header: search by name, text and tag, and filter by tag and type. */
export default function SearchBar() {
  const open = useFilterStore((state) => state.open);
  const filter = useFilterStore((state) => state.filter);
  const tagState = useLibraryStore((state) => state.tags);
  const result = useFilterResult();
  const matchesOnly = useSettingsStore(
    (state) => state.settings.filterSelectsMatches,
  );
  if (!open) return null;

  const store = useFilterStore.getState();
  const everything = allTags(tagState);
  const chosen = everything.filter((tag) => filter.tags.includes(tag.id));
  const available = everything.filter((tag) => !filter.tags.includes(tag.id));
  const hasAny =
    filter.text !== "" || filter.tags.length > 0 || filter.kinds.length > 0;

  return (
    <div
      role="search"
      className="bg-background flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2 text-xs"
    >
      <input
        id={SEARCH_INPUT_ID}
        autoFocus
        value={filter.text}
        placeholder="Search names, text and tags…"
        aria-label="Search"
        className="bg-background focus:ring-ring h-7 w-64 min-w-0 rounded border px-2 outline-none focus:ring-1"
        onChange={(event) => store.setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") store.setOpen(false);
        }}
      />

      <div className="flex items-center gap-1" aria-label="Type">
        {FILTER_KINDS.map((kind) => {
          const on = filter.kinds.includes(kind);
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={on}
              className={`rounded-full border px-2.5 py-1 ${
                on
                  ? "bg-primary text-primary-foreground border-primary"
                  : "hover:bg-accent"
              }`}
              onClick={() => store.toggleKind(kind)}
            >
              {KIND_LABELS[kind]}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {chosen.map((tag) => (
          <span
            key={tag.id}
            className="bg-primary text-primary-foreground inline-flex items-center gap-1 rounded-full py-0.5 pr-1 pl-2.5"
          >
            {tag.name}
            <button
              type="button"
              aria-label={`Stop filtering by ${tag.name}`}
              className="hover:bg-primary-foreground/20 flex size-4 items-center justify-center rounded-full"
              onClick={() => store.removeTag(tag.id)}
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <select
          value=""
          aria-label="Filter by tag"
          disabled={available.length === 0}
          className="bg-background h-7 rounded border px-1.5 outline-none disabled:opacity-50"
          onChange={(event) => {
            if (event.target.value) store.addTag(event.target.value);
          }}
        >
          <option value="">
            {everything.length === 0 ? "No tags yet" : "Tag…"}
          </option>
          {available.map((tag) => (
            <option key={tag.id} value={tag.id}>
              {tag.name}
            </option>
          ))}
        </select>
      </div>

      <span className="text-muted-foreground ml-1" aria-live="polite">
        {result
          ? `${result.matches} match${result.matches === 1 ? "" : "es"}, the rest dimmed`
          : ""}
      </span>

      <label className="ml-auto flex items-center gap-1.5">
        <input
          type="checkbox"
          checked={matchesOnly}
          onChange={(event) =>
            useSettingsStore
              .getState()
              .update({ filterSelectsMatches: event.target.checked })
          }
        />
        Select matches only
      </label>

      <div className="flex items-center gap-1">
        {hasAny && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={store.clear}
          >
            Clear
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Close search"
          title="Close search (Esc)"
          onClick={() => store.setOpen(false)}
        >
          <X className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
