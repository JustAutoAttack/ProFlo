import type { TextData } from "@/domain/canvas/annotations";
import type { LibraryObject } from "@/domain/library/library";

export type Annotation = Extract<
  LibraryObject,
  { kind: "text" | "drawing" | "shape" | "comment" }
>;
export type ApplyText = (patch: Partial<TextData>) => void;

export const FIELDSET = "m-0 min-w-0 border-0 p-0";
