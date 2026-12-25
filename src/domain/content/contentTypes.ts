import type { ImageAsset } from "@/domain/canvas/space";

/** The kinds of content that can be filtered by. A new kind is one entry here. */
export const CONTENT_TYPES = [{ id: "image", label: "Images" }] as const;

export type ContentType = (typeof CONTENT_TYPES)[number]["id"];

/** Every item is an image for now. */
export const contentType: (asset: ImageAsset) => ContentType = () => "image";
