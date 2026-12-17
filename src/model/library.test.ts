import { describe, expect, it } from "vitest";
import {
  applyEdits,
  fromSnapshot,
  placementsIn,
  ROOT_ID,
  type LibraryObject,
  type Placement,
} from "./library";

const rect = (x: number) => ({ x, y: 0, width: 10, height: 10 });
const space = (id: number, title = "A"): LibraryObject => ({
  id,
  kind: "space",
  title,
});
const placement = (id: number, inSpace: number, object: number): Placement => ({
  id,
  space: inSpace,
  object,
  rect: rect(0),
});

const start = fromSnapshot({
  objects: [space(ROOT_ID, "Home")],
  placements: [],
  canUndo: false,
  canRedo: false,
});

describe("library state", () => {
  it("builds from a snapshot", () => {
    expect(start.objects[ROOT_ID].title).toBe("Home");
    expect(placementsIn(start, ROOT_ID)).toEqual([]);
  });

  it("adds objects and placements, listed by id", () => {
    const next = applyEdits(start, [
      { type: "addObject", object: space(5) },
      { type: "addPlacement", placement: placement(7, ROOT_ID, 5) },
      { type: "addPlacement", placement: placement(6, ROOT_ID, 5) },
    ]);
    expect(placementsIn(next, ROOT_ID).map((p) => p.id)).toEqual([6, 7]);
  });

  it("renames and moves", () => {
    const added = applyEdits(start, [
      { type: "addObject", object: space(5) },
      { type: "addPlacement", placement: placement(6, ROOT_ID, 5) },
    ]);
    const next = applyEdits(added, [
      { type: "setTitle", object: 5, from: "A", to: "B" },
      { type: "setRect", placement: 6, from: rect(0), to: rect(40) },
    ]);
    expect(next.objects[5].title).toBe("B");
    expect(next.placements[6].rect.x).toBe(40);
  });

  it("removes objects and placements", () => {
    const added = applyEdits(start, [
      { type: "addObject", object: space(5) },
      { type: "addPlacement", placement: placement(6, ROOT_ID, 5) },
    ]);
    const next = applyEdits(added, [
      { type: "removePlacement", placement: placement(6, ROOT_ID, 5) },
      { type: "removeObject", object: space(5) },
    ]);
    expect(next.objects[5]).toBeUndefined();
    expect(next.placements[6]).toBeUndefined();
  });

  it("leaves the old state untouched", () => {
    applyEdits(start, [{ type: "addObject", object: space(5) }]);
    expect(start.objects[5]).toBeUndefined();
  });

  it("throws when it is out of sync", () => {
    expect(() =>
      applyEdits(start, [{ type: "setTitle", object: 99, from: "a", to: "b" }]),
    ).toThrow();
    expect(() =>
      applyEdits(start, [{ type: "addObject", object: space(ROOT_ID) }]),
    ).toThrow();
  });
});
