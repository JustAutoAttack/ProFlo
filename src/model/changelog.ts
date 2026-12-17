export type ChangelogGroup = { label: string | null; items: string[] };
export type ChangelogRelease = { title: string; groups: ChangelogGroup[] };

/**
 * Reads CHANGELOG.md: a `## ` line starts a release, a `### ` line starts a group inside it,
 * and `- ` lines are the entries. A more indented line carries on the entry above it.
 * Anything before the first release is ignored.
 */
export function parseChangelog(text: string): ChangelogRelease[] {
  const releases: ChangelogRelease[] = [];
  let release: ChangelogRelease | null = null;
  let group: ChangelogGroup | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (line.startsWith("## ")) {
      release = { title: line.slice(3).trim(), groups: [] };
      releases.push(release);
      group = null;
    } else if (line.startsWith("### ") && release) {
      group = { label: line.slice(4).trim(), items: [] };
      release.groups.push(group);
    } else if (/^[-*]\s+/.test(line) && release) {
      if (!group) {
        group = { label: null, items: [] };
        release.groups.push(group);
      }
      group.items.push(line.replace(/^[-*]\s+/, ""));
    } else if (/^\s+\S/.test(line) && group && group.items.length > 0) {
      group.items[group.items.length - 1] += " " + line.trim();
    }
  }
  return releases;
}
