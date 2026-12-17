import { create } from "zustand";

/** Whether the Settings page is showing, and what the Settings search box holds. */
export const useSettingsPage = create<{
  open: boolean;
  setOpen: (open: boolean) => void;
  query: string;
  setQuery: (query: string) => void;
}>()((set) => ({
  open: false,
  // Closing the page clears the search
  setOpen: (open) => set(open ? { open } : { open, query: "" }),
  query: "",
  setQuery: (query) => set({ query }),
}));
