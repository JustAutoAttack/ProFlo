// suggestTags.test.ts
import { describe, expect, it } from "vitest";
import type { Tag } from "@/domain/library/library";
import { suggestTags } from "./suggestTags";

const tag = (id: number, name: string) => ({ id, name }) as unknown as Tag;
const all = [tag(1, "Red"), tag(2, "Blue"), tag(3, "Reddish")];

describe("suggestTags", () => {
  it("skips tags already on the item", () => {
    expect(suggestTags(all, [tag(1, "Red")], "").map((t) => t.id)).toEqual([
      2, 3,
    ]);
  });
  it("matches case-insensitively on any part of the name", () => {
    expect(suggestTags(all, [], " ED ").map((t) => t.id)).toEqual([1, 3]);
  });
  it("caps the list", () => {
    expect(suggestTags(all, [], "", 1)).toHaveLength(1);
  });
});
