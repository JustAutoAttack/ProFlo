import { Copy, Link2, TriangleAlert } from "lucide-react";

/** How each kind of content is marked, the same everywhere. */
export const CONTENT_KINDS = {
  live: {
    label: "Live",
    Icon: Link2,
    badge: "bg-emerald-700 text-white",
    hint: "Live: follows the original file",
  },
  clone: {
    label: "Clone",
    Icon: Copy,
    badge: "bg-sky-700 text-white",
    hint: "Clone: kept inside ProFlo",
  },
  missing: {
    label: "Missing",
    Icon: TriangleAlert,
    badge: "bg-destructive text-white",
    hint: "Missing: the file is not where it was",
  },
} as const;
