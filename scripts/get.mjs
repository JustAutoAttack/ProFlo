// Run from the repository root: node bundle-bugs.mjs
// Writes lag.md with the git state and the code that can run when something moves.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

// Folders and files to collect. Tests are skipped.
const wanted = [
  "src/app",
  "src/engine",
  "src/stores",
  "src/domain",
  "src/ipc",
  "src/modules/app-behavior",
  "src/modules/details",
  "src/modules/editing",
  "src/modules/navigation",
  "src/modules/workspaces",
  "src/modules/organization",
  "src/modules/safety/backup/BackupEvents.tsx",
  "src/modules/safety/storage",
  "src/modules/first-use/dashboard/useProjectSummaries.ts",
  "src-tauri/src/ipc/library",
  "src-tauri/src/domain/edits",
  "src-tauri/src/app",
];

if (!existsSync("src")) {
  console.error("No src folder here. Run this from the repository root.");
  process.exit(1);
}

function git(...args) {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (error) {
    return `git ${args.join(" ")} failed: ${error.message}\n`;
  }
}

const files = git(
  "ls-files",
  "--cached",
  "--others",
  "--exclude-standard",
  "--",
  ...wanted,
)
  .split("\n")
  .filter(
    (path) =>
      /\.(tsx?|rs)$/.test(path) &&
      !/\.test\.tsx?$|tests\.rs$/.test(path) &&
      existsSync(path),
  );

const state = [
  "## git status",
  git("status", "--short"),
  "## git stash list",
  git("stash", "list"),
  "## git log",
  git("log", "--oneline", "-8"),
].join("\n");

const sections = [...new Set(files)].map((path) => {
  const code = readFileSync(path, "utf8").trimEnd();
  return `## ${path}\n\n\`\`\`${path.split(".").pop()}\n${code}\n\`\`\`\n`;
});

const output = [state, ...sections].join("\n");
writeFileSync("lag.md", output);

console.log(
  `Wrote lag.md: ${sections.length} files, ${Math.round(output.length / 1024)} KB`,
);
