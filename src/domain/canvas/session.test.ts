import { legacyId, ROOT_ID } from "@/domain/library/library";
import { describe, expect, it } from "vitest";
import { DEFAULT_SESSION, parseSession, type Session } from "./session";

describe("parseSession", () => {
  it("reads what it wrote", () => {
    const session: Session = {
      nav: {
        path: [legacyId(1), legacyId(4), legacyId(9)],
        camera: { x: -12.5, y: 30, zoom: 2.25 },
      },
      views: {
        canvas: {
          path: [legacyId(1), legacyId(4)],
          camera: { x: 0, y: 0, zoom: 1 },
        },
        "canvas-2": {
          path: [legacyId(1), legacyId(4), legacyId(9)],
          camera: { x: 8, y: -3, zoom: 0.5 },
        },
      },
      treeOpen: true,
      detailsOpen: false,
      developerOpen: true,
    };
    expect(parseSession(JSON.stringify(session))).toEqual(session);
  });

  it("keeps the old single view and starts with no per-canvas views", () => {
    const old = JSON.stringify({
      nav: {
        path: [legacyId(1), legacyId(2)],
        camera: { x: 1, y: 2, zoom: 3 },
      },
      treeOpen: false,
      detailsOpen: false,
      developerOpen: false,
    });
    const session = parseSession(old);
    expect(session.nav).toEqual({
      path: [legacyId(1), legacyId(2)],
      camera: { x: 1, y: 2, zoom: 3 },
    });
    expect(session.views).toEqual({});
  });

  it("drops a bad canvas view and keeps the good ones", () => {
    const saved = JSON.stringify({
      views: {
        canvas: { path: [legacyId(1)], camera: { x: 0, y: 0, zoom: 1 } },
        "canvas-2": { path: [], camera: { x: 0, y: 0, zoom: 1 } },
        "canvas-3": { path: [legacyId(1)], camera: { x: 0, y: 0, zoom: -1 } },
      },
    });
    expect(Object.keys(parseSession(saved).views)).toEqual(["canvas"]);
  });

  it("falls back to defaults for nothing or nonsense", () => {
    expect(parseSession(null)).toEqual(DEFAULT_SESSION);
    expect(parseSession("")).toEqual(DEFAULT_SESSION);
    expect(parseSession("not json")).toEqual(DEFAULT_SESSION);
    expect(parseSession("42")).toEqual(DEFAULT_SESSION);
  });

  it("drops a damaged location but keeps the rest", () => {
    const text = JSON.stringify({
      nav: { path: [legacyId(1), "x"], camera: { x: 0, y: 0, zoom: 1 } },
      treeOpen: true,
    });
    const session = parseSession(text);
    expect(session.nav).toBeNull();
    expect(session.treeOpen).toBe(true);
  });

  it("refuses a camera that cannot be drawn", () => {
    for (const camera of [
      { x: 0, y: 0, zoom: 0 },
      { x: 0, y: 0, zoom: -1 },
      { x: null, y: 0, zoom: 1 },
      { x: 0, y: 0 },
    ]) {
      const text = JSON.stringify({ nav: { path: [legacyId(1)], camera } });
      expect(parseSession(text).nav).toBeNull();
    }
  });

  it("refuses an empty path", () => {
    const text = JSON.stringify({
      nav: { path: [], camera: { x: 0, y: 0, zoom: 1 } },
    });
    expect(parseSession(text).nav).toBeNull();
  });

  it("converts ids saved as integers", () => {
    const old = JSON.stringify({
      nav: { path: [1, 4], camera: { x: 0, y: 0, zoom: 1 } },
    });
    expect(parseSession(old).nav?.path).toEqual([ROOT_ID, legacyId(4)]);
  });
});
