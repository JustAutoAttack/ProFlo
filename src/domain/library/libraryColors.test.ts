import { describe, expect, it } from "vitest";
import {
  applyEdits,
  emptyLibrary,
  type Edit,
  type LibraryState,
} from "./library";

function withSpace(): LibraryState {
  const state = emptyLibrary();
  state.objects[1] = { id: 1, kind: "space", title: "Home" };
  state.objects[2] = { id: 2, kind: "image", title: "pic", assetId: "a.jpg" };
  return state;
}

describe("color edits", () => {
  it("sets and clears a space's colors without touching the original state", () => {
    const before = withSpace();
    const set: Edit[] = [
      { type: "setBackground", object: 1, from: null, to: "#112233" },
      { type: "setBorder", object: 1, from: null, to: "#aabbcc" },
    ];
    const after = applyEdits(before, set);
    expect(after.objects[1]).toMatchObject({
      title: "Home",
      background: "#112233",
      border: "#aabbcc",
    });
    expect(before.objects[1]).not.toHaveProperty("background");

    const cleared = applyEdits(after, [
      { type: "setBackground", object: 1, from: "#112233", to: null },
    ]);
    expect(cleared.objects[1]).toMatchObject({
      background: null,
      border: "#aabbcc",
    });
  });

  it("sets and clears a space's grid color", () => {
    const set = applyEdits(withSpace(), [
      { type: "setGrid", object: 1, from: null, to: "#445566" },
    ]);
    expect(set.objects[1]).toMatchObject({ grid: "#445566" });

    const cleared = applyEdits(set, [
      { type: "setGrid", object: 1, from: "#445566", to: null },
    ]);
    expect(cleared.objects[1]).toMatchObject({ grid: null });
  });

  it("keeps colors through a rename", () => {
    const colored = applyEdits(withSpace(), [
      { type: "setBorder", object: 1, from: null, to: "#00ff00" },
    ]);
    const renamed = applyEdits(colored, [
      { type: "setTitle", object: 1, from: "Home", to: "Base" },
    ]);
    expect(renamed.objects[1]).toMatchObject({
      title: "Base",
      border: "#00ff00",
    });
  });

  it("throws when the edit does not fit the state", () => {
    expect(() =>
      applyEdits(withSpace(), [
        { type: "setBackground", object: 99, from: null, to: "#112233" },
      ]),
    ).toThrow();
    expect(() =>
      applyEdits(withSpace(), [
        { type: "setBackground", object: 2, from: null, to: "#112233" },
      ]),
    ).toThrow();
  });
});
