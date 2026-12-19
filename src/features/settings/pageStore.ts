import { create } from "zustand";

/**
 * Whether the Settings page is showing, what the Settings search box holds, and a section
 * the page should scroll to once it shows.
 */
export const useSettingsPage = create<{
  open: boolean;
  setOpen: (open: boolean) => void;
  query: string;
  setQuery: (query: string) => void;
  /** The id of a section to scroll to. The page clears it once it has. */
  section: string | null;
  setSection: (section: string | null) => void;
  /** Opens Settings on one section, with the search cleared so it is not hidden. */
  showSection: (section: string) => void;
}>()((set) => ({
  open: false,
  // Closing the page clears the search
  setOpen: (open) => set(open ? { open } : { open, query: "", section: null }),
  query: "",
  setQuery: (query) => set({ query }),
  section: null,
  setSection: (section) => set({ section }),
  showSection: (section) => set({ open: true, query: "", section }),
}));
