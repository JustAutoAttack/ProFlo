import { legacyId } from "@/domain/library/library";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Applied, Snapshot } from "@/domain/library/library";

vi.mock("@/ipc/library", () => ({
  loadSnapshot: vi.fn(),
  createSpace: vi.fn(),
  createImage: vi.fn(),
  renameObject: vi.fn(),
  setPlacementRect: vi.fn(),
  undo: vi.fn(),
  redo: vi.fn(),
}));

import * as ipc from "@/ipc/library";
import { useLibraryStore } from "./library";

const rect = { x: 0, y: 0, width: 10, height: 10 };
const object = { id: legacyId(2), kind: "space" as const, title: "Campaign" };
const placement = {
  id: legacyId(3),
  space: legacyId(1),
  object: legacyId(2),
  rect,
};

const snapshot: Snapshot = {
  objects: [{ id: legacyId(1), kind: "space", title: "Home" }],
  placements: [],
  canUndo: false,
  canRedo: false,
};

const created: Applied = {
  label: "Create Campaign",
  edits: [
    { type: "addObject", object },
    { type: "addPlacement", placement },
  ],
  canUndo: true,
  canRedo: false,
};

const undone: Applied = {
  label: "Create Campaign",
  edits: [
    { type: "removePlacement", placement },
    { type: "removeObject", object },
  ],
  canUndo: false,
  canRedo: true,
};

beforeEach(() => {
  vi.resetAllMocks();
  useLibraryStore.setState(useLibraryStore.getInitialState(), true);
  vi.mocked(ipc.loadSnapshot).mockResolvedValue(snapshot);
});

describe("library store", () => {
  it("loads the snapshot", async () => {
    await useLibraryStore.getState().load();
    const state = useLibraryStore.getState();
    expect(state.ready).toBe(true);
    expect(state.library.objects[legacyId(1)].title).toBe("Home");
  });

  it("applies what Rust returns and reports the new object's id", async () => {
    await useLibraryStore.getState().load();
    vi.mocked(ipc.createSpace).mockResolvedValue(created);
    const id = await useLibraryStore
      .getState()
      .createSpace(legacyId(1), "Campaign", rect);
    const state = useLibraryStore.getState();
    expect(id).toBe(legacyId(2));
    expect(state.library.objects[legacyId(2)].title).toBe("Campaign");
    expect(state.library.placements[legacyId(3)]).toEqual(placement);
    expect(state.canUndo).toBe(true);
  });

  it("applies undo, and ignores an undo with nothing to undo", async () => {
    await useLibraryStore.getState().load();
    vi.mocked(ipc.createSpace).mockResolvedValue(created);
    await useLibraryStore.getState().createSpace(legacyId(1), "Campaign", rect);

    vi.mocked(ipc.undo).mockResolvedValue(undone);
    await useLibraryStore.getState().undo();
    expect(
      useLibraryStore.getState().library.objects[legacyId(2)],
    ).toBeUndefined();
    expect(useLibraryStore.getState().canRedo).toBe(true);

    vi.mocked(ipc.undo).mockResolvedValue(null);
    await useLibraryStore.getState().undo();
    expect(useLibraryStore.getState().error).toBeNull();
  });

  it("keeps its state and records the error when Rust refuses", async () => {
    await useLibraryStore.getState().load();
    vi.mocked(ipc.createSpace).mockRejectedValue(
      "position or size is not valid",
    );
    const id = await useLibraryStore
      .getState()
      .createSpace(legacyId(1), "Flat", rect);
    const state = useLibraryStore.getState();
    expect(id).toBeNull();
    expect(state.error).toBe("position or size is not valid");
    expect(Object.keys(state.library.objects)).toEqual([legacyId(1)]);
  });

  it("resyncs from Rust when the edits do not fit its state", async () => {
    await useLibraryStore.getState().load();
    vi.mocked(ipc.renameObject).mockResolvedValue({
      label: "Rename",
      edits: [{ type: "setTitle", object: legacyId(99), from: "a", to: "b" }],
      canUndo: true,
      canRedo: false,
    });
    await useLibraryStore.getState().rename(legacyId(99), "b");
    expect(ipc.loadSnapshot).toHaveBeenCalledTimes(2);
    expect(useLibraryStore.getState().error).toContain("out of sync");
  });
});
