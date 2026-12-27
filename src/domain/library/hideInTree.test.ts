import { legacyId } from "@/domain/library/library";
import { describe, expect, it } from "vitest";
import { applyEdits, type LibraryState } from "./library";

const start: LibraryState = {
  objects: {
    [legacyId(2)]: { id: legacyId(2), title: "A", kind: "space" },
    [legacyId(3)]: {
      id: legacyId(3),
      title: "pic",
      kind: "image",
      assetId: "pic.jpg",
    },
  },
  placements: {},
};

describe("setHideInTree", () => {
  it("sets the flag, and the reverse edit puts it back", () => {
    const hidden = applyEdits(start, [
      { type: "setHideInTree", object: legacyId(2), from: false, to: true },
    ]);
    expect(hidden.objects[legacyId(2)]).toMatchObject({ hideInTree: true });
    const shown = applyEdits(hidden, [
      { type: "setHideInTree", object: legacyId(2), from: true, to: false },
    ]);
    expect(shown.objects[legacyId(2)]).toMatchObject({ hideInTree: false });
  });

  it("leaves the state it was given untouched", () => {
    applyEdits(start, [
      { type: "setHideInTree", object: legacyId(2), from: false, to: true },
    ]);
    expect(start.objects[legacyId(2)]).not.toHaveProperty("hideInTree");
  });

  it("refuses an object that is not a space", () => {
    expect(() =>
      applyEdits(start, [
        { type: "setHideInTree", object: legacyId(3), from: false, to: true },
      ]),
    ).toThrow();
  });
});
