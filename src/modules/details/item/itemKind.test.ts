import { legacyId } from "@/domain/library/library";
import { describe, expect, it } from "vitest";
import { ROOT_ID, type LibraryObject } from "@/domain/library/library";
import { itemKind } from "./itemKind";

const obj = (o: object) => o as LibraryObject;

describe("itemKind", () => {
  it("tells Home from other spaces", () => {
    expect(itemKind(obj({ id: ROOT_ID, kind: "space" }))).toBe("home");
    expect(itemKind(obj({ id: legacyId(2), kind: "space" }))).toBe("space");
  });
  it.each(["text", "drawing", "image"] as const)("names %s", (kind) => {
    expect(itemKind(obj({ id: legacyId(2), kind }))).toBe(kind);
  });
});
