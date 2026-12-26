import { legacyId } from "@/domain/library/library";
import { describe, expect, it } from "vitest";
import { deriveSpaceStore, hueFor } from "./deriveSpaceStore";
import {
  fromSnapshot,
  ROOT_ID,
  type LibraryObject,
  type Placement,
} from "@/domain/library/library";
import type { ImageAsset } from "./space";

const rect = (x: number, y: number, width: number, height: number) => ({
  x,
  y,
  width,
  height,
});

const asset = (id: string): ImageAsset => ({
  id,
  name: id,
  width: 400,
  height: 200,
  url: `/${id}`,
  hasAlpha: false,
});

function library(objects: LibraryObject[], placements: Placement[]) {
  return fromSnapshot({
    objects: [{ id: ROOT_ID, kind: "space", title: "Home" }, ...objects],
    placements,
    canUndo: false,
    canRedo: false,
  });
}

const objects: LibraryObject[] = [
  { id: legacyId(2), kind: "space", title: "Sub" },
  { id: legacyId(3), kind: "image", title: "pic", assetId: "a.jpg" },
];
const placements: Placement[] = [
  {
    id: legacyId(5),
    space: ROOT_ID,
    object: legacyId(2),
    rect: rect(600, 100, 300, 300),
  },
  {
    id: legacyId(4),
    space: ROOT_ID,
    object: legacyId(3),
    rect: rect(0, 0, 400, 200),
  },
  {
    id: legacyId(6),
    space: legacyId(2),
    object: legacyId(3),
    rect: rect(0, 0, 200, 100),
  },
];
const assets = { "a.jpg": asset("a.jpg") };

describe("deriveSpaceStore", () => {
  it("makes an empty root from an empty library", () => {
    const store = deriveSpaceStore(library([], []), {});
    expect(store.rootId).toBe(legacyId(1));
    expect(store.spaces[legacyId(1)].title).toBe("Home");
    expect(store.spaces[legacyId(1)].items).toEqual([]);
  });

  it("throws without a global space", () => {
    const empty = fromSnapshot({
      objects: [],
      placements: [],
      canUndo: false,
      canRedo: false,
    });
    expect(() => deriveSpaceStore(empty, {})).toThrow();
  });

  it("turns placements into items, in placement id order", () => {
    const store = deriveSpaceStore(library(objects, placements), assets);
    const root = store.spaces[legacyId(1)];
    expect(root.items).toHaveLength(2);
    expect(root.items[0]).toMatchObject({
      kind: "image",
      id: legacyId(4),
      assetId: "a.jpg",
      home: rect(0, 0, 400, 200),
    });
    expect(root.items[1]).toMatchObject({
      kind: "space",
      id: legacyId(5),
      spaceId: legacyId(2),
      home: rect(600, 100, 300, 300),
    });
    expect(store.spaces[legacyId(2)].items).toHaveLength(1);
    expect(store.spaces[legacyId(2)].title).toBe("Sub");
  });

  it("bounds a space by its items, padded so the largest item is a third of it", () => {
    const store = deriveSpaceStore(library(objects, placements), assets);
    expect(store.spaces[legacyId(1)].bounds).toEqual(
      rect(-150, -250, 1200, 900),
    );
  });

  it("packs every thumbnail inside the thumbnail size", () => {
    const store = deriveSpaceStore(library(objects, placements), assets);
    const root = store.spaces[legacyId(1)];
    for (const item of root.items) {
      expect(item.thumb.x).toBeGreaterThanOrEqual(-1e-9);
      expect(item.thumb.y).toBeGreaterThanOrEqual(-1e-9);
      expect(item.thumb.x + item.thumb.width).toBeLessThanOrEqual(
        root.thumbSize.width + 1e-6,
      );
      expect(item.thumb.y + item.thumb.height).toBeLessThanOrEqual(
        root.thumbSize.height + 1e-6,
      );
    }
  });

  it("leaves out images whose file is not loaded", () => {
    const store = deriveSpaceStore(library(objects, placements), {});
    expect(store.spaces[legacyId(1)].items.map((item) => item.kind)).toEqual([
      "space",
    ]);
  });

  it("passes the assets through", () => {
    const store = deriveSpaceStore(library(objects, placements), assets);
    expect(store.assets).toBe(assets);
  });

  it("gives each space a stable hue", () => {
    expect(hueFor(legacyId(2))).toBe(hueFor(legacyId(2)));
    expect(hueFor(legacyId(2))).not.toBe(hueFor(legacyId(3)));
    for (const id of [1, 2, 99, 12345].map(legacyId)) {
      expect(hueFor(id)).toBeGreaterThanOrEqual(0);
      expect(hueFor(id)).toBeLessThan(360);
    }
  });
});
