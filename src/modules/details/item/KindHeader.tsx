import {
  Box,
  Brush,
  FileText,
  Home,
  Image as ImageIcon,
  MessageCircle,
  Shapes,
  Type,
} from "lucide-react";
import type { LibraryObject } from "@/domain/library/library";
import { itemKind, KIND_LABEL, type ItemKind } from "./itemKind";

const ICONS: Record<ItemKind, typeof Box> = {
  home: Home,
  space: Box,
  text: Type,
  drawing: Brush,
  shape: Shapes,
  comment: MessageCircle,
  image: ImageIcon,
  document: FileText,
};

export function KindHeader({
  object,
  chosen,
}: {
  object: LibraryObject;
  chosen: boolean;
}) {
  const kind = itemKind(object);
  const Icon = ICONS[kind];
  return (
    <div className="text-muted-foreground mb-3 flex items-center gap-1.5 text-xs">
      <Icon className="size-3.5" />
      {KIND_LABEL[kind]}
      {!chosen && kind !== "home" && <span>· you are here</span>}
    </div>
  );
}
