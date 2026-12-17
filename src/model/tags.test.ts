import { describe, expect, it } from "vitest";
import type { Edit, Tag } from "./library";
import {
  allTags,
  applyTagEdits,
  emptyTags,
  findTagByName,
  tagsOf,
  usageCount,
} from "./tags";

const moodboard: Tag = { id: 10, name: "Moodboard" };
const color: Tag = { id: 11, name: "color" };

function build(edits: Edit[]) {
  return applyTagEdits(emptyTags(), edits);
}

describe("tags", () => {
  it("lists the tags on an object, by name", () => {
    const state = build([
      { type: "addTag", tag: moodboard },
      { type: "addTag", tag: color },
      { type: "tagObject", object: 2, tag: 10 },
      { type: "tagObject", object: 2, tag: 11 },
    ]);
    expect(tagsOf(state, 2).map((tag) => tag.name)).toEqual([
      "color",
      "Moodboard",
    ]);
    expect(tagsOf(state, 3)).toEqual([]);
    expect(usageCount(state, 10)).toBe(1);
  });

  it("renaming a tag changes it for every object that has it", () => {
    let state = build([
      { type: "addTag", tag: moodboard },
      { type: "tagObject", object: 2, tag: 10 },
      { type: "tagObject", object: 3, tag: 10 },
    ]);
    state = applyTagEdits(state, [
      { type: "setTagName", tag: 10, from: "Moodboard", to: "Reference" },
    ]);
    expect(tagsOf(state, 2)[0].name).toBe("Reference");
    expect(tagsOf(state, 3)[0].name).toBe("Reference");
  });

  it("untagging and deleting a tag update the counts", () => {
    let state = build([
      { type: "addTag", tag: moodboard },
      { type: "tagObject", object: 2, tag: 10 },
      { type: "tagObject", object: 3, tag: 10 },
    ]);
    state = applyTagEdits(state, [{ type: "untagObject", object: 2, tag: 10 }]);
    expect(usageCount(state, 10)).toBe(1);
    state = applyTagEdits(state, [
      { type: "untagObject", object: 3, tag: 10 },
      { type: "removeTag", tag: moodboard },
    ]);
    expect(allTags(state)).toEqual([]);
    expect(usageCount(state, 10)).toBe(0);
  });

  it("finds a tag by name ignoring case, and keeps the same state for other edits", () => {
    const state = build([{ type: "addTag", tag: moodboard }]);
    expect(findTagByName(state, "  moodBOARD ")?.id).toBe(10);
    expect(findTagByName(state, "")).toBeUndefined();
    const same = applyTagEdits(state, [
      { type: "setTitle", object: 2, from: "a", to: "b" },
    ]);
    expect(same).toBe(state);
  });
});
