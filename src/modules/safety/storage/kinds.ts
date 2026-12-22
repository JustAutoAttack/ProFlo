import type { StorageKind } from "@/modules/safety/storage/storage";

export const STORAGE_LABEL: Record<StorageKind, string> = {
  content: "Content",
  previews: "Cache",
  autosaves: "Auto-saves",
  database: "Database",
  trash: "Trash",
};

/** The color of each kind in the bar. */
export const STORAGE_BAR: Record<StorageKind, string> = {
  content: "bg-sky-500",
  previews: "bg-violet-500",
  autosaves: "bg-amber-500",
  database: "bg-emerald-500",
  trash: "bg-red-500",
};

/** The tinted square behind each kind's icon. */
export const STORAGE_SWATCH: Record<StorageKind, string> = {
  content: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  previews: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  autosaves: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  database: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  trash: "bg-red-500/15 text-red-600 dark:text-red-400",
};
