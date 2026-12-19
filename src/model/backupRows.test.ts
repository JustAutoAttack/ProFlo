import { describe, expect, it } from "vitest";
import { BACKUP_KINDS, KIND_LABEL, isSafety } from "./backupRows";

describe("backup rows", () => {
  it("labels every kind", () => {
    for (const kind of BACKUP_KINDS) {
      expect(KIND_LABEL[kind].length).toBeGreaterThan(0);
    }
  });

  it("treats only the restore and reset copies as safety copies", () => {
    expect(BACKUP_KINDS.filter(isSafety)).toEqual([
      "beforeRestore",
      "beforeReset",
    ]);
  });
});
