import { describe, expect, it } from "vitest";
import {
  applyEdits,
  createdPlacementIds,
  emptyLibrary,
  trashId,
  trashedPlacements,
  type Applied,
  type LibraryState,
} from "./library";

const rect = { x: 0, y: 0, width: 10, height: 10 };

function withTrash(): LibraryState {
  return {
    objects: {
      1: { id: 1, kind: "space", title: "Home" },
      2: { id: 2, kind: "space", title: "Trash", trash: true },
      3: { id: 3, kind: "space", title: "A" },
    },
    placements: { 4: { id: 4, space: 2, object: 3, rect } },
  };
}

function applied(edits: Applied["edits"]): Applied {
  return { label: "test", edits, canUndo: true, canRedo: false };
}

describe("the trash", () => {
  it("is absent until something has been deleted", () => {
    expect(trashId(emptyLibrary())).toBeNull();
    expect(trashedPlacements(emptyLibrary())).toEqual([]);
  });

  it("finds the flagged space and what it holds", () => {
    const state = withTrash();
    expect(trashId(state)).toBe(2);
    expect(trashedPlacements(state).map((p) => p.id)).toEqual([4]);
  });

  it("holds nothing once an item is restored", () => {
    const restored = applyEdits(withTrash(), [
      { type: "setSpace", placement: 4, from: 2, to: 1 },
    ]);
    expect(trashedPlacements(restored)).toEqual([]);
    expect(restored.placements[4].space).toBe(1);
  });
});

describe("createdPlacementIds", () => {
  it("lists the top-level copies and skips the ones inside them", () => {
    const result = applied([
      { type: "addObject", object: { id: 10, kind: "space", title: "A" } },
      {
        type: "addObject",
        object: { id: 11, kind: "image", title: "p", assetId: "p" },
      },
      {
        type: "addPlacement",
        placement: { id: 12, space: 10, object: 11, rect },
      },
      {
        type: "addPlacement",
        placement: { id: 13, space: 1, object: 10, rect },
      },
    ]);
    expect(createdPlacementIds(result)).toEqual([13]);
  });

  it("counts links, which add placements but no objects", () => {
    const result = applied([
      {
        type: "addPlacement",
        placement: { id: 20, space: 1, object: 3, rect },
      },
    ]);
    expect(createdPlacementIds(result)).toEqual([20]);
  });
});
