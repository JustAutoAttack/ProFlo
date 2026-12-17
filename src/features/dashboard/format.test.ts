import { describe, expect, it } from "vitest";
import { formatBytes, plural, timeAgo } from "./format";

describe("formatBytes", () => {
  it("scales to a readable unit", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(formatBytes(250 * 1024 * 1024)).toBe("250 MB");
  });
});

describe("plural", () => {
  it("only adds an s when it is not one", () => {
    expect(plural(1, "image")).toBe("1 image");
    expect(plural(0, "image")).toBe("0 images");
    expect(plural(2, "text", "texts")).toBe("2 texts");
  });
});

describe("timeAgo", () => {
  it("speaks in the largest sensible unit", () => {
    const now = 1_000_000;
    expect(timeAgo(now - 10, now)).toBe("just now");
    expect(timeAgo(now - 120, now)).toBe("2 minutes ago");
    expect(timeAgo(now - 3600, now)).toBe("1 hour ago");
    expect(timeAgo(now - 86400 * 3, now)).toBe("3 days ago");
  });
});
