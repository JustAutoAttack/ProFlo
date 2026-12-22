import type { Tag } from "@/domain/library/library";

/** Tags not already on the item whose name contains the typed text. */
export function suggestTags(
  all: Tag[],
  have: Tag[],
  text: string,
  limit = 8,
): Tag[] {
  const taken = new Set(have.map((tag) => tag.id));
  const typed = text.trim().toLowerCase();
  return all
    .filter(
      (tag) => !taken.has(tag.id) && tag.name.toLowerCase().includes(typed),
    )
    .slice(0, limit);
}
