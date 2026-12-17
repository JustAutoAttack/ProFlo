import { describe, expect, it } from "vitest";
import { noticeKindFor } from "./notices";

describe("noticeKindFor", () => {
  it("sorts messages into kinds", () => {
    expect(noticeKindFor("Copied 3 items")).toBe("clipboard");
    expect(noticeKindFor("Pasted 2 items as links")).toBe("clipboard");
    expect(noticeKindFor("Deleted 4 items")).toBe("delete");
    expect(noticeKindFor("Empty Trash")).toBe("delete");
    expect(noticeKindFor("Imported 2 images")).toBe("import");
    expect(noticeKindFor("Backup saved")).toBe("backup");
    expect(noticeKindFor("Library restored")).toBe("backup");
    expect(noticeKindFor("Undo: Move")).toBe("history");
    expect(noticeKindFor("Undid 3 steps")).toBe("history");
    expect(
      noticeKindFor("ProFlo 1.2.0 is available. See Settings > About."),
    ).toBe("updates");
  });

  it("uses the fallback for anything it does not recognise", () => {
    expect(noticeKindFor("Diagnostics copied")).toBe("other");
    expect(noticeKindFor("Grouped 3 items", "organize")).toBe("organize");
  });
});
