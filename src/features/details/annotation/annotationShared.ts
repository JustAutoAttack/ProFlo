import type { TextData } from "@/model/annotations";
import type { LibraryObject } from "@/model/library";

export type Annotation = Extract<LibraryObject, { kind: "text" | "drawing" }>;
export type ApplyText = (patch: Partial<TextData>) => void;

export const FIELDSET = "m-0 min-w-0 border-0 p-0";
