import { ROOT_ID, type LibraryObject } from "@/domain/library/library";

export type ItemKind = "home" | "space" | "text" | "drawing" | "image" | "document";

export function itemKind(object: LibraryObject): ItemKind {
  if (object.id === ROOT_ID) return "home";
  if (object.kind === "space") return "space";
  if (object.kind === "text") return "text";
  if (object.kind === "drawing") return "drawing";
  if (object.kind === "document") return "document";
  return "image";
}

export const KIND_LABEL: Record<ItemKind, string> = {
  home: "Home",
  space: "Space",
  text: "Text",
  drawing: "Drawing",
  image: "Image",
  document: "Document",
};
