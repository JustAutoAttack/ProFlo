import type { SpaceItem } from "@/domain/canvas/space";

/** Items being carried into another space (or linked copies following the pointer). */
export type Carry = { items: SpaceItem[]; from: string } | null;
