import { isDocumentName } from "./documents";
import type { ImageAsset } from "@/domain/canvas/space";

/** The kinds of content that can be filtered by. A new kind is one entry here. */
export const CONTENT_TYPES = [
  { id: "image", label: "Images" },
  { id: "document", label: "Documents" },
] as const;

export type ContentType = (typeof CONTENT_TYPES)[number]["id"];

export const contentType = (asset: ImageAsset): ContentType =>
  isDocumentName(asset.url) ? "document" : "image";
