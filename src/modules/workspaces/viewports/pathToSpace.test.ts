import { describe, expect, it } from "vitest";
import { pathToSpace } from "./pathToSpace";

// 1 holds 2 and 3, 2 holds 4, 3 holds 4, 4 links back to 1
const children: Record<string, string[]> = {
  "1": ["2", "3"],
  "2": ["4"],
  "3": ["4"],
  "4": ["1"],
};
const find = (target: string) =>
  pathToSpace("1", target, (id) => children[id] ?? []);

describe("pathToSpace", () => {
  it("finds the shortest path from the root", () => {
    expect(find("4")).toEqual(["1", "2", "4"]);
    expect(find("1")).toEqual(["1"]);
  });

  it("ends on a loop when the space is not there", () => {
    expect(find("9")).toBeNull();
  });
});
