import type { appearancesOf, LibraryObject } from "@/domain/library/library";
import type { useLibraryStore } from "@/stores/library/library";

export type Library = ReturnType<typeof useLibraryStore.getState>["library"];
export type Appearances = ReturnType<typeof appearancesOf>;
export type SpaceItem = Extract<LibraryObject, { kind: "space" }>;
