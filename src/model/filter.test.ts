import { describe, expect, it } from "vitest";
import { computeFiltered, EMPTY_FILTER, type Filter } from "./filter";
import type { LibraryObject, LibraryState, Placement } from "./library";
import { applyTagEdits, emptyTags } from "./tags";

const rect = { x: 0, y: 0, width: 1, height: 1 };

// Home (1) holds Board (space 2, placement 10) and Dog (image 4, placement 12).
// Board holds Cat (image 3, placement 11). Cat is tagged Pets (20).
function library(): LibraryState {
  const objects: LibraryObject[] = [
    { id: 1, title: "Home", kind: "space" },
    { id: 2, title: "Board", kind: "space" },
    { id: 3, title: "Cat", kind: "image", assetId: "a" },
    { id: 4, title: "Dog", kind: "image", assetId: "b" },
  ];
  const placements: Placement[] = [
    { id: 10, space: 1, object: 2, rect },
    { id: 11, space: 2, object: 3, rect },
    { id: 12, space: 1, object: 4, rect },
  ];
  return {
    objects: Object.fromEntries(objects.map((o) => [o.id, o])),
    placements: Object.fromEntries(placements.map((p) => [p.id, p])),
  };
}

const tags = applyTagEdits(emptyTags(), [
  { type: "addTag", tag: { id: 20, name: "Pets" } },
  { type: "tagObject", object: 3, tag: 20 },
]);

const run = (filter: Partial<Filter>) =>
  computeFiltered(library(), tags, { ...EMPTY_FILTER, ...filter });
const ids = (set: Set<number>) => [...set].sort((a, b) => a - b);

describe("computeFiltered", () => {
  it("flags nothing when no filter is set", () => {
    const result = run({});
    expect(result.flagged.size).toBe(0);
    expect(result.matches).toBe(0);
  });

  it("matches words in titles, ignoring case, and keeps the space that holds the match", () => {
    const result = run({ text: "CAT" });
    expect(ids(result.flagged)).toEqual([12]);
    expect(result.matches).toBe(1);
  });

  it("filters by type", () => {
    const result = run({ kinds: ["space"] });
    expect(ids(result.flagged)).toEqual([11, 12]);
    expect(result.matches).toBe(1);
  });

  it("filters by tag", () => {
    expect(ids(run({ tags: [20] }).flagged)).toEqual([12]);
  });

  it("finds an item by the name of its tag", () => {
    expect(ids(run({ text: "pets" }).flagged)).toEqual([12]);
  });

  it("ignores a tag that no longer exists", () => {
    expect(ids(run({ tags: [99], text: "dog" }).flagged)).toEqual([10, 11]);
  });
});
