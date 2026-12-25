import { isDocumentName } from "@/domain/content/documents";
import type { LibraryObject } from "@/domain/library/library";
import { useAssetStore } from "./assets";

/** A document is stored like an image, with a text file behind it. */
export const isDocumentObject = (object: LibraryObject) =>
  object.kind === "image" &&
  isDocumentName(useAssetStore.getState().assets[object.assetId]?.url ?? "");
