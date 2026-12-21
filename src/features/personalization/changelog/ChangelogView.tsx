import { useMemo, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

const FILES = import.meta.glob("../../assets/changelogs/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

type Group = { label: string; items: string[] };
type Release = { title: string; groups: Group[] };

function versionParts(version: string): number[] {
  return version.split(".").map((part) => parseInt(part, 10) || 0);
}

function compareVersions(a: string, b: string): number {
  const x = versionParts(a);
  const y = versionParts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (y[i] ?? 0) - (x[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

function parseRelease(version: string, text: string): Release {
  const groups: Group[] = [];
  let current: Group | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^#{2,4}\s+(.*)$/.exec(line);
    if (heading) {
      current = { label: heading[1].trim(), items: [] };
      groups.push(current);
      continue;
    }
    const item = /^[-*]\s+(.*)$/.exec(line);
    if (item && current) current.items.push(item[1].trim());
  }
  return {
    title: version,
    groups: groups.filter((group) => group.items.length > 0),
  };
}

/**
 * Splits an item into its bold short name and the rest of the sentence.
 * The changelog format is `**Short name:** sentence`.
 */
function splitItem(text: string): { name: string | null; body: string } {
  const match = /^\*\*([^*]+)\*\*\s*(.*)$/.exec(text);
  if (!match) return { name: null, body: text };
  return { name: match[1].trim(), body: match[2].trim() };
}

/** Turns `**bold**` into bold text. Everything else stays plain text. */
function renderInline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.length > 4 && part.startsWith("**") && part.endsWith("**") ? (
      <strong key={index} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

/** The release notes bundled with this build, newest first. The newest is open. */
export default function ChangelogView() {
  const releases = useMemo(
    () =>
      Object.entries(FILES)
        .map(([path, text]) => ({
          version: (path.split("/").pop() ?? "").replace(/\.md$/, ""),
          text,
        }))
        .sort((a, b) => compareVersions(a.version, b.version))
        .map(({ version, text }) => parseRelease(version, text)),
    [],
  );

  if (releases.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">No release notes yet.</p>
    );
  }

  return (
    <div className="flex flex-col gap-2 select-text">
      {releases.map((release, index) => (
        <details
          key={release.title}
          open={index === 0}
          className="group rounded-lg border"
        >
          <summary className="hover:bg-accent hover:text-accent-foreground inline-flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors select-none [&::-webkit-details-marker]:hidden">
            <ChevronRight className="size-4 shrink-0 transition-transform group-open:rotate-90" />
            {release.title}
          </summary>
          <div className="flex flex-col gap-5 border-t px-4 pt-4 pb-4">
            {release.groups.map((group) => (
              <div key={group.label}>
                <h5 className="text-primary mb-2 text-xs font-medium tracking-wide uppercase">
                  {group.label}
                </h5>
                <ul className="flex flex-col">
                  {group.items.map((item, itemIndex) => {
                    const { name, body } = splitItem(item);
                    return (
                      <li
                        key={itemIndex}
                        className="border-b py-2.5 text-sm leading-relaxed last:border-b-0"
                      >
                        {name && (
                          <span className="text-foreground font-semibold">
                            {name}
                          </span>
                        )}
                        {name && body && " "}
                        <span className="text-muted-foreground">
                          {renderInline(body)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}
