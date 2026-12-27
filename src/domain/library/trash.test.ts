import { legacyId } from "@/domain/library/library";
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
      [legacyId(1)]: { id: legacyId(1), kind: "space", title: "Home" },
      [legacyId(2)]: {
        id: legacyId(2),
        kind: "space",
        title: "Trash",
        trash: true,
      },
      [legacyId(3)]: { id: legacyId(3), kind: "space", title: "A" },
    },
    placements: {
      [legacyId(4)]: {
        id: legacyId(4),
        space: legacyId(2),
        object: legacyId(3),
        rect,
      },
    },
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
    expect(trashId(state)).toBe(legacyId(2));
    expect(trashedPlacements(state).map((p) => p.id)).toEqual([legacyId(4)]);
  });

  it("holds nothing once an item is restored", () => {
    const restored = applyEdits(withTrash(), [
      {
        type: "setSpace",
        placement: legacyId(4),
        from: legacyId(2),
        to: legacyId(1),
      },
    ]);
    expect(trashedPlacements(restored)).toEqual([]);
    expect(restored.placements[legacyId(4)].space).toBe(legacyId(1));
  });
});

describe("createdPlacementIds", () => {
  it("lists the top-level copies and skips the ones inside them", () => {
    const result = applied([
      {
        type: "addObject",
        object: { id: legacyId(10), kind: "space", title: "A" },
      },
      {
        type: "addObject",
        object: { id: legacyId(11), kind: "image", title: "p", assetId: "p" },
      },
      {
        type: "addPlacement",
        placement: {
          id: legacyId(12),
          space: legacyId(10),
          object: legacyId(11),
          rect,
        },
      },
      {
        type: "addPlacement",
        placement: {
          id: legacyId(13),
          space: legacyId(1),
          object: legacyId(10),
          rect,
        },
      },
    ]);
    expect(createdPlacementIds(result)).toEqual([legacyId(13)]);
  });

  it("counts links, which add placements but no objects", () => {
    const result = applied([
      {
        type: "addPlacement",
        placement: {
          id: legacyId(20),
          space: legacyId(1),
          object: legacyId(3),
          rect,
        },
      },
    ]);
    expect(createdPlacementIds(result)).toEqual([legacyId(20)]);
  });
});
