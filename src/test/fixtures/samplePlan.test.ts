import { describe, expect, it } from "vitest";
import type { NewNode } from "@/domain/library/library";
import { buildSamplePlan } from "./samplePlan";
import type { ImageAsset, Rect } from "@/domain/canvas/space";

const assets: ImageAsset[] = ["a", "b", "c"].map((id) => ({
  id,
  name: id,
  width: 6144,
  height: 2096,
  url: `/${id}.jpg`,
  hasAlpha: false,
}));

function walk(
  nodes: NewNode[],
  visit: (node: NewNode, depth: number) => void,
  depth = 1,
) {
  for (const node of nodes) {
    visit(node, depth);
    if (node.kind === "space") walk(node.children ?? [], visit, depth + 1);
  }
}

function count(nodes: NewNode[]) {
  let spaces = 0;
  let images = 0;
  let deepest = 0;
  walk(nodes, (node, depth) => {
    if (node.kind === "space") {
      spaces++;
      deepest = Math.max(deepest, depth);
    } else images++;
  });
  return { spaces, images, deepest };
}

function overlap(a: Rect, b: Rect, margin: number) {
  return !(
    a.x + a.width + margin <= b.x ||
    b.x + b.width + margin <= a.x ||
    a.y + a.height + margin <= b.y ||
    b.y + b.height + margin <= a.y
  );
}

describe("buildSamplePlan", () => {
  it("nests 12 deep with 192 spaces by default", () => {
    const { spaces, deepest } = count(buildSamplePlan(assets));
    expect(deepest).toBe(12);
    expect(spaces).toBe(192);
  });

  it("follows the depth option", () => {
    const { spaces, deepest } = count(buildSamplePlan(assets, { depth: 3 }));
    expect(deepest).toBe(3);
    expect(spaces).toBe(30);
  });

  it("has no images when there are no assets", () => {
    const { images, spaces } = count(buildSamplePlan([], { depth: 3 }));
    expect(images).toBe(0);
    expect(spaces).toBe(30);
  });

  it("only uses the assets it was given", () => {
    const ids = new Set(assets.map((a) => a.id));
    walk(buildSamplePlan(assets, { depth: 3 }), (node) => {
      if (node.kind === "image") expect(ids.has(node.assetId)).toBe(true);
    });
  });

  it("is the same every time", () => {
    expect(buildSamplePlan(assets, { depth: 4 })).toEqual(
      buildSamplePlan(assets, { depth: 4 }),
    );
  });

  it("adds extra images to the root only", () => {
    const base = buildSamplePlan(assets, { depth: 2 });
    const more = buildSamplePlan(assets, { depth: 2, rootExtraImages: 20 });
    const rootImages = (nodes: NewNode[]) =>
      nodes.filter((node) => node.kind === "image").length;
    expect(rootImages(more) - rootImages(base)).toBe(20);
  });

  it("gives every node a valid size and keeps siblings apart", () => {
    const check = (nodes: NewNode[]) => {
      nodes.forEach((node, i) => {
        expect(node.rect.width).toBeGreaterThan(0);
        expect(node.rect.height).toBeGreaterThan(0);
        for (const other of nodes.slice(i + 1)) {
          expect(overlap(node.rect, other.rect, 120)).toBe(false);
        }
        if (node.kind === "space") check(node.children ?? []);
      });
    };
    check(buildSamplePlan(assets, { depth: 4 }));
  });
});
