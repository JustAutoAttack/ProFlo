import { createContext } from "react";

/** The item with an open text editor on this canvas, if any. */
export const EditingContext = createContext<string | null>(null);
