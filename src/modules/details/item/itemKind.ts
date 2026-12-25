import { ROOT_ID, type LibraryObject } from "@/domain/library/library";

export type ItemKind =
  "home" | "space" | "text" | "drawing" | "comment" | "image" | "document";

export function itemKind(object: LibraryObject): ItemKind {
  if (object.id === ROOT_ID) return "home";
  if (object.kind === "space") return "space";
  if (object.kind === "text") return "text";
  if (object.kind === "drawing") return "drawing";
  if (object.kind === "comment") return "comment";
  if (object.kind === "document") return "document";
  return "image";
}

export const KIND_LABEL: Record<ItemKind, string> = {
  home: "Home",
  space: "Space",
  text: "Text",
  drawing: "Drawing",
  comment: "Comment",
  image: "Image",
  document: "Document",
};
