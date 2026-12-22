import { describe, expect, it } from "vitest";
import { applyEdits, type LibraryState } from "./library";

const start: LibraryState = {
  objects: {
    2: { id: 2, title: "A", kind: "space" },
    3: { id: 3, title: "pic", kind: "image", assetId: "pic.jpg" },
  },
  placements: {},
};

describe("setHideInTree", () => {
  it("sets the flag, and the reverse edit puts it back", () => {
    const hidden = applyEdits(start, [
      { type: "setHideInTree", object: 2, from: false, to: true },
    ]);
    expect(hidden.objects[2]).toMatchObject({ hideInTree: true });
    const shown = applyEdits(hidden, [
      { type: "setHideInTree", object: 2, from: true, to: false },
    ]);
    expect(shown.objects[2]).toMatchObject({ hideInTree: false });
  });

  it("leaves the state it was given untouched", () => {
    applyEdits(start, [
      { type: "setHideInTree", object: 2, from: false, to: true },
    ]);
    expect(start.objects[2]).not.toHaveProperty("hideInTree");
  });

  it("refuses an object that is not a space", () => {
    expect(() =>
      applyEdits(start, [
        { type: "setHideInTree", object: 3, from: false, to: true },
      ]),
    ).toThrow();
  });
});
