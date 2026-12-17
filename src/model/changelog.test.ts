import { describe, expect, it } from "vitest";
import { parseChangelog } from "./changelog";

describe("parseChangelog", () => {
  it("reads releases, groups and entries, newest first as written", () => {
    const releases = parseChangelog(
      [
        "# Changelog",
        "Some words before the first release.",
        "",
        "## Unreleased",
        "### Added",
        "- One",
        "- Two",
        "### Fixed",
        "- Three that goes",
        "  on to a second line",
        "",
        "## 0.1.2",
        "- Loose entry",
      ].join("\n"),
    );
    expect(releases.map((release) => release.title)).toEqual([
      "Unreleased",
      "0.1.2",
    ]);
    expect(releases[0].groups).toEqual([
      { label: "Added", items: ["One", "Two"] },
      { label: "Fixed", items: ["Three that goes on to a second line"] },
    ]);
    expect(releases[1].groups).toEqual([
      { label: null, items: ["Loose entry"] },
    ]);
  });

  it("returns nothing for text with no release", () => {
    expect(parseChangelog("# Changelog\n\n- stray")).toEqual([]);
    expect(parseChangelog("")).toEqual([]);
  });
});
