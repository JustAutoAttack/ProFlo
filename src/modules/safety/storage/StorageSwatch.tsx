import {
  Database,
  History,
  Image as ImageIcon,
  LayoutGrid,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import type { StorageKind } from "@/modules/safety/storage/storage";
import { STORAGE_SWATCH } from "./kinds";

const ICONS: Record<StorageKind, LucideIcon> = {
  content: ImageIcon,
  previews: LayoutGrid,
  autosaves: History,
  database: Database,
  trash: Trash2,
};

/** One icon per kind of stored thing, on its color. */
export default function StorageSwatch({
  kind,
  size = "md",
}: {
  kind: StorageKind;
  size?: "sm" | "md";
}) {
  const Icon = ICONS[kind];
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-md ${
        size === "sm" ? "size-6" : "size-8"
      } ${STORAGE_SWATCH[kind]}`}
    >
      <Icon className={size === "sm" ? "size-3.5" : "size-4"} />
    </span>
  );
}
