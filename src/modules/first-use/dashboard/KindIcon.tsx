import {
  Box,
  Folder,
  Image as ImageIcon,
  Pencil,
  Shapes,
  Type,
} from "lucide-react";
import type { Kind } from "./dashboardStats";

/** One icon per kind of thing, used everywhere a kind is named. */
export function KindIcon({
  kind,
  className,
}: {
  kind: Kind;
  className: string;
}) {
  switch (kind) {
    case "project":
      return <Folder className={className} />;
    case "images":
      return <ImageIcon className={className} />;
    case "texts":
      return <Type className={className} />;
    case "drawings":
      return <Pencil className={className} />;
    case "shapes":
      return <Shapes className={className} />;
    case "spaces":
      return <Box className={className} />;
  }
}
