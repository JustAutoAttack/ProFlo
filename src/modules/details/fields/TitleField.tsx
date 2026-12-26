import type { Id } from "@/domain/library/library";
import { useLibraryStore } from "@/stores/library/library";

/** Applies on Enter or when you click away. Escape puts the old title back. */
export function TitleField({ id, title }: { id: Id; title: string }) {
  return (
    <input
      key={`${id}:${title}`}
      defaultValue={title}
      aria-label="Title"
      className="bg-background h-8 w-full rounded-md border px-2 text-sm"
      onBlur={(event) => {
        const next = event.currentTarget.value.trim();
        if (!next) {
          event.currentTarget.value = title;
          return;
        }
        if (next !== title) void useLibraryStore.getState().rename(id, next);
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          event.currentTarget.value = title;
          event.currentTarget.blur();
        }
      }}
    />
  );
}
