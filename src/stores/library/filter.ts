import { create } from "zustand";
import {
  EMPTY_FILTER,
  computeFiltered,
  isFilterActive,
  type Filter,
  type FilterKind,
  type FilterResult,
} from "@/domain/library/filter";
import type { Id, LibraryState } from "@/domain/library/library";
import type { TagState } from "@/domain/library/tags";
import { useLibraryStore } from "./library";
import { useAssetStore } from "./assets";
import { useSettingsStore } from "@/stores/settings/settings";

type FilterStore = {
  /** The search bar under the header. Closing it clears the filter. */
  open: boolean;
  filter: Filter;
  setOpen: (open: boolean) => void;
  toggle: () => void;
  setText: (text: string) => void;
  toggleKind: (kind: FilterKind) => void;
  addTag: (tag: Id) => void;
  removeTag: (tag: Id) => void;
  clear: () => void;
};

export const useFilterStore = create<FilterStore>()((set) => ({
  open: false,
  filter: EMPTY_FILTER,
  setOpen: (open) =>
    set((state) => ({ open, filter: open ? state.filter : EMPTY_FILTER })),
  toggle: () =>
    set((state) => ({
      open: !state.open,
      filter: state.open ? EMPTY_FILTER : state.filter,
    })),
  setText: (text) => set((state) => ({ filter: { ...state.filter, text } })),
  toggleKind: (kind) =>
    set((state) => ({
      filter: {
        ...state.filter,
        kinds: state.filter.kinds.includes(kind)
          ? state.filter.kinds.filter((other) => other !== kind)
          : [...state.filter.kinds, kind],
      },
    })),
  addTag: (tag) =>
    set((state) =>
      state.filter.tags.includes(tag)
        ? state
        : { filter: { ...state.filter, tags: [...state.filter.tags, tag] } },
    ),
  removeTag: (tag) =>
    set((state) => ({
      filter: {
        ...state.filter,
        tags: state.filter.tags.filter((other) => other !== tag),
      },
    })),
  clear: () => set({ filter: EMPTY_FILTER }),
}));

let cache: {
  assets: unknown;
  library: LibraryState;
  tags: TagState;
  filter: Filter;
  result: FilterResult;
} | null = null;

/** Worked out once per change, however many canvases, frames and tree rows ask for it. */
function resultFor(
  library: LibraryState,
  tags: TagState,
  filter: Filter,
): FilterResult {
  const { assets } = useAssetStore.getState();
  if (
    cache &&
    cache.assets === assets &&
    cache.library === library &&
    cache.tags === tags &&
    cache.filter === filter
  ) {
    return cache.result;
  }
  const result = computeFiltered(library, tags, filter);
  cache = { assets, library, tags, filter, result };
  return result;
}

/** The result of the filter, or null while the search bar is closed or has nothing set. */
export function useFilterResult(): FilterResult | null {
  const open = useFilterStore((state) => state.open);
  const filter = useFilterStore((state) => state.filter);
  const library = useLibraryStore((state) => state.library);
  const tags = useLibraryStore((state) => state.tags);
  // Which objects are documents depends on the loaded assets
  useAssetStore((state) => state.assets);
  if (!open || !isFilterActive(filter)) return null;
  return resultFor(library, tags, filter);
}

/** Placement ids to draw faint, or null when nothing is being filtered. */
export function useFiltered(): Set<Id> | null {
  return useFilterResult()?.flagged ?? null;
}

/**
 * The ids that a click or a selection box may pick up. While a filter is on and "matches only"
 * is set, that is the placements that match it. Otherwise every id.
 */
export function selectableIds(ids: string[]): string[] {
  const { open, filter } = useFilterStore.getState();
  const only = useSettingsStore.getState().settings.filterSelectsMatches;
  if (!only || !open || !isFilterActive(filter)) return ids;
  const { library, tags } = useLibraryStore.getState();
  const { matched } = resultFor(library, tags, filter);
  return ids.filter((id) => matched.has(id));
}
