import { describe, expect, it } from "vitest";
import { COLLAPSED_SIZE } from "./collapseConstants";
import { leafIds, openLimits, planLimits, type GridNode } from "./gridPlan";

const leaf = (id: string): GridNode => ({ type: "leaf", data: { id } });
const branch = (...data: GridNode[]): GridNode => ({ type: "branch", data });

describe("planLimits", () => {
  it("collapses a dock along the axis its siblings are split on", () => {
    const limits = planLimits(
      branch(leaf("a"), leaf("b")),
      true,
      new Set(["a"]),
    );
    expect(limits.get("a")).toEqual({
      ...openLimits(),
      minimumWidth: COLLAPSED_SIZE,
      maximumWidth: COLLAPSED_SIZE,
    });
    expect(limits.get("b")).toEqual(openLimits());
  });

  it("collapses the height when the split is vertical", () => {
    const limits = planLimits(
      branch(leaf("a"), leaf("b")),
      false,
      new Set(["a"]),
    );
    expect(limits.get("a")).toEqual({
      ...openLimits(),
      minimumHeight: COLLAPSED_SIZE,
      maximumHeight: COLLAPSED_SIZE,
    });
  });

  it("lets docks stretch when everything in a split is collapsed", () => {
    const limits = planLimits(
      branch(leaf("a"), leaf("b")),
      true,
      new Set(["a", "b"]),
    );
    expect(limits.get("a")).toEqual(openLimits());
    expect(limits.get("b")).toEqual(openLimits());
  });

  it("collapses a column whose docks are all collapsed as a whole", () => {
    const root = branch(leaf("a"), branch(leaf("b"), leaf("c")));
    const limits = planLimits(root, true, new Set(["b", "c"]));
    expect(limits.get("a")).toEqual(openLimits());
    for (const id of ["b", "c"]) {
      expect(limits.get(id)).toEqual({
        ...openLimits(),
        minimumWidth: COLLAPSED_SIZE,
        maximumWidth: COLLAPSED_SIZE,
      });
    }
  });
});

describe("leafIds", () => {
  it("collects every dock in a nested grid", () => {
    const ids = new Set<string>();
    leafIds(branch(leaf("a"), branch(leaf("b"), leaf("c"))), ids);
    expect([...ids].sort()).toEqual(["a", "b", "c"]);
  });
});
