import type { appearancesOf, LibraryObject } from "@/model/library";
import type { useLibraryStore } from "@/stores/library";

export type Library = ReturnType<typeof useLibraryStore.getState>["library"];
export type Appearances = ReturnType<typeof appearancesOf>;
export type SpaceItem = Extract<LibraryObject, { kind: "space" }>;
