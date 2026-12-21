#!/usr/bin/env node
// R2 mover. One bucket per run, a pure move plus import rewrites, nothing else.
//
//   node scripts/move.mjs                       list buckets
//   node scripts/move.mjs first-use             dry run: show moves and rewrites
//   node scripts/move.mjs first-use --apply     do it (git mv, then rewrite imports)
//   node scripts/move.mjs first-use --verbose   dry run, listing every rewritten import
//   --force                                     skip the clean-working-tree check
//
// Import style is preserved: "@/x" stays an alias, "./x" stays relative.
// Directory imports ("@/features/settings") stay directory imports.
// scripts/triage.json keys follow the files, so the ledger does not go stale.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ARGS = process.argv.slice(2);
const BUCKET = ARGS.find((a) => !a.startsWith("--"));
const APPLY = ARGS.includes("--apply");
const VERBOSE = ARGS.includes("--verbose");
const FORCE = ARGS.includes("--force");

// ---------------------------------------------------------------------------
// The map. [from, to] pairs. Paths not starting with "src/" are under src/features/.
// A "from" ending in "/" moves a whole folder, structure kept. Exact files win over folders.
// Run the buckets in this order, one commit each.
// ---------------------------------------------------------------------------
const BUCKETS = {
  "first-use": [
    ["dashboard/", "first-use/dashboard/"],
    ["dashboard/HeaderTitle.tsx", "src/app/header/HeaderTitle.tsx"],
    ["lifecycle/FirstRunSetup.tsx", "first-use/wizard/FirstRunSetup.tsx"],
  ],

  "app-behavior": [
    [
      "lifecycle/LifecycleEvents.tsx",
      "app-behavior/lifecycle/LifecycleEvents.tsx",
    ],
    ["lifecycle/actions.ts", "app-behavior/lifecycle/actions.ts"],
    ["updates/", "app-behavior/updates/"],
    ["window/", "app-behavior/window/"],
  ],

  personalization: [
    ["settings/", "personalization/settings/"],
    [
      "settings/ChangelogDialog.tsx",
      "personalization/changelog/ChangelogDialog.tsx",
    ],
    [
      "settings/ChangelogView.tsx",
      "personalization/changelog/ChangelogView.tsx",
    ],
    [
      "settings/changelogStore.ts",
      "personalization/changelog/changelogStore.ts",
    ],
    [
      "settings/IconAccentSync.tsx",
      "personalization/appearance/IconAccentSync.tsx",
    ],
    ["settings/LookSync.tsx", "personalization/appearance/LookSync.tsx"],
    [
      "settings/PlainColorsIndicator.tsx",
      "personalization/appearance/PlainColorsIndicator.tsx",
    ],
    [
      "settings/RadialOptions.tsx",
      "personalization/quick-actions/RadialOptions.tsx",
    ],
    [
      "settings/QuickSlotPicker.tsx",
      "personalization/quick-actions/QuickSlotPicker.tsx",
    ],
    [
      "settings/quickSlotModel.tsx",
      "personalization/quick-actions/quickSlotModel.tsx",
    ],
    ["settings/SavedLayouts.tsx", "workspaces/layouts/SavedLayouts.tsx"],
    ["notices/Notices.tsx", "personalization/notices/Notices.tsx"],
    ["radial/", "personalization/quick-actions/"],
    [
      "shortcuts/ShortcutCaptureDialog.tsx",
      "personalization/shortcuts/ShortcutCaptureDialog.tsx",
    ],
  ],

  safety: [
    ["organize/TrashButton.tsx", "safety/trash/TrashButton.tsx"],
    ["organize/TrashDialog.tsx", "safety/trash/TrashDialog.tsx"],
    ["organize/DeleteShortcut.tsx", "safety/trash/DeleteShortcut.tsx"],
    ["organize/deleteActions.ts", "safety/trash/deleteActions.ts"],
    ["storage/", "safety/storage/"],
    ["backup/", "safety/backup/"],
    ["projects/projectFiles.ts", "safety/project-files/projectFiles.ts"],
  ],

  navigation: [
    ["navigation/Breadcrumbs.tsx", "navigation/breadcrumbs/Breadcrumbs.tsx"],
    ["organize/navigateActions.ts", "navigation/linked/navigateActions.ts"],
    ["tree/", "navigation/tree/"],
  ],

  organization: [
    ["organize/spaceRules.ts", "organization/spaces/spaceRules.ts"],
    ["organize/spaceRules.test.ts", "organization/spaces/spaceRules.test.ts"],
    ["organize/spaceActions.ts", "organization/spaces/spaceActions.ts"],
    ["tools/ArrangePanel.tsx", "organization/auto-layout/ArrangePanel.tsx"],
    ["search/SearchBar.tsx", "organization/search/SearchBar.tsx"],
  ],

  editing: [
    ["organize/actionHelpers.ts", "editing/selection/actionHelpers.ts"],
    ["organize/transform.ts", "editing/transform/transform.ts"],
    ["organize/clipboardActions.ts", "editing/clipboard/clipboardActions.ts"],
    [
      "organize/ClipboardShortcuts.tsx",
      "editing/clipboard/ClipboardShortcuts.tsx",
    ],
    ["organize/pasteLayout.ts", "editing/clipboard/pasteLayout.ts"],
    [
      "organize/BatchRenameDialog.tsx",
      "editing/batch-rename/BatchRenameDialog.tsx",
    ],
    // The old barrel. It dissolves later, when importers move to bucket indexes.
    ["organize/actions.ts", "editing/actions.ts"],
  ],

  canvas: [
    ["tools/Toolbar.tsx", "canvas/toolbar/Toolbar.tsx"],
    ["tools/Hotkeys.tsx", "canvas/toolbar/Hotkeys.tsx"],
    ["tools/StepPanel.tsx", "canvas/steps/StepPanel.tsx"],
    ["context-menu/", "canvas/context-menu/"],
  ],

  content: [
    ["import/ImportDialogs.tsx", "content/import/ImportDialogs.tsx"],
    ["import/UrlImportDialog.tsx", "content/import/UrlImportDialog.tsx"],
    ["images/ImagePicker.tsx", "content/library/ImagePicker.tsx"],
  ],

  workspaces: [
    ["details/", "workspaces/details/"],
    ["focus/FocusButton.tsx", "workspaces/focus/FocusButton.tsx"],
  ],
};

// ---------------------------------------------------------------------------
const abs = (p) => (p.startsWith("src/") ? p : `src/features/${p}`);
const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function fail(lines) {
  console.error(lines.join("\n"));
  process.exit(1);
}

if (!BUCKET) {
  console.log("Buckets, in the order to run them:\n");
  for (const [name, entries] of Object.entries(BUCKETS)) {
    console.log(`  ${name.padEnd(14)} ${entries.length} rules`);
  }
  console.log(
    "\nUsage: node scripts/move.mjs <bucket> [--apply] [--verbose] [--force]",
  );
  process.exit(0);
}
if (!BUCKETS[BUCKET]) {
  fail([`Unknown bucket "${BUCKET}". Run without arguments to list them.`]);
}

const allFiles = walk(path.join(ROOT, "src")).map(rel).sort();
const fileSet = new Set(allFiles);

// ---------- moves ----------
const entries = BUCKETS[BUCKET];
const moves = new Map(); // old path -> new path
const missing = [];

for (const [f, t] of entries.filter(([f]) => f.endsWith("/"))) {
  const from = abs(f);
  const to = abs(t);
  const hits = allFiles.filter((x) => x.startsWith(from));
  if (!hits.length) missing.push(from);
  for (const h of hits) moves.set(h, to + h.slice(from.length));
}

for (const [f, t] of entries.filter(([f]) => !f.endsWith("/"))) {
  const from = abs(f);
  const to = abs(t);
  if (!fileSet.has(from)) {
    // Already moved by a folder rule that ran earlier is fine; a typo is not.
    missing.push(from);
    continue;
  }
  moves.set(from, to);
  const snap = `${path.posix.dirname(from)}/__snapshots__/${path.posix.basename(from)}.snap`;
  if (fileSet.has(snap)) {
    moves.set(
      snap,
      `${path.posix.dirname(to)}/__snapshots__/${path.posix.basename(to)}.snap`,
    );
  }
}

for (const [from, to] of [...moves]) if (from === to) moves.delete(from);

// ---------- collisions ----------
{
  const seen = new Map();
  const problems = [];
  for (const [from, to] of moves) {
    if (seen.has(to))
      problems.push(`${seen.get(to)} and ${from} both go to ${to}`);
    seen.set(to, from);
    if (fileSet.has(to) && !moves.has(to)) {
      problems.push(`${from} would overwrite existing ${to}`);
    }
  }
  if (problems.length)
    fail(["Collisions, nothing done:", ...problems.map((p) => `  ${p}`)]);
}

const newFileSet = new Set(allFiles.map((f) => moves.get(f) ?? f));

// ---------- import rewriting ----------
function resolve(fromFile, spec, set) {
  let base;
  if (spec.startsWith("@/")) base = `src/${spec.slice(2)}`;
  else if (spec.startsWith(".")) {
    base = path.posix.normalize(
      path.posix.join(path.posix.dirname(fromFile), spec),
    );
  } else return null;
  const tries = [
    [base, "exact"],
    [`${base}.ts`, "file"],
    [`${base}.tsx`, "file"],
    [`${base}/index.ts`, "index"],
    [`${base}/index.tsx`, "index"],
  ];
  for (const [p, kind] of tries) if (set.has(p)) return { target: p, kind };
  return null;
}

function formatSpec(alias, importerNew, target, kind) {
  let p = target;
  if (kind === "file") p = p.replace(/\.tsx?$/, "");
  if (kind === "index") p = path.posix.dirname(p);
  if (alias) return `@/${p.slice("src/".length)}`;
  let r = path.posix.relative(path.posix.dirname(importerNew), p);
  if (r === "") r = ".";
  if (!r.startsWith(".")) r = `./${r}`;
  return r;
}

// from "x"  |  import "x"  |  import("x"), require("x"), vi.mock("x") and friends
const SPEC_PATTERNS = [
  /(\bfrom\s*)(["'])([^"'\n]+)\2/g,
  /(\bimport\s*)(["'])([^"'\n]+)\2/g,
  /(\b(?:import|require|vi\.(?:mock|doMock|importActual|importMock|unmock))\s*\(\s*)(["'])([^"'\n]+)\2/g,
];

const rewrites = [];
const errors = [];
const outputs = new Map(); // new path -> new text, only where the text changed

for (const file of allFiles.filter((f) => /\.tsx?$/.test(f))) {
  const newPath = moves.get(file) ?? file;
  const importerMoved = newPath !== file;
  const original = fs.readFileSync(file, "utf8");
  let text = original;

  for (const pattern of SPEC_PATTERNS) {
    text = text.replace(pattern, (whole, pre, quote, spec) => {
      const hit = resolve(file, spec, fileSet);
      if (!hit) return whole;
      const movedTarget = moves.get(hit.target) ?? hit.target;
      const alias = spec.startsWith("@/");
      if (movedTarget === hit.target && (alias || !importerMoved)) return whole;

      const next = formatSpec(alias, newPath, movedTarget, hit.kind);
      const check = resolve(newPath, next, newFileSet);
      if (!check || check.target !== movedTarget) {
        errors.push(
          `${file}: "${spec}" -> "${next}" does not resolve to ${movedTarget}`,
        );
        return whole;
      }
      if (next === spec) return whole;
      rewrites.push(`${newPath}: ${spec} -> ${next}`);
      return `${pre}${quote}${next}${quote}`;
    });
  }

  if (text !== original) outputs.set(newPath, text);
}

if (errors.length)
  fail(["Rewrite errors, nothing done:", ...errors.map((e) => `  ${e}`)]);

// ---------- report ----------
console.log(`Bucket: ${BUCKET}`);
console.log(`Files to move: ${moves.size}`);
console.log(
  `Import specifiers to rewrite: ${rewrites.length} in ${outputs.size} files`,
);
if (missing.length) {
  console.log(`\nSource not found (typo, or already moved):`);
  for (const m of missing) console.log(`  ${m}`);
}

console.log(`\nMoves:`);
for (const [from, to] of [...moves].sort((a, b) => a[1].localeCompare(b[1]))) {
  console.log(`  ${from}\n    -> ${to}`);
}

if (VERBOSE) {
  console.log(`\nRewrites:`);
  for (const r of rewrites) console.log(`  ${r}`);
}

if (!APPLY) {
  console.log(`\nDry run. Nothing changed. Add --apply to do it.`);
  process.exit(0);
}

// ---------- apply ----------
if (!FORCE) {
  let dirty = "";
  try {
    dirty = execFileSync("git", ["status", "--porcelain"], {
      encoding: "utf8",
    }).trim();
  } catch {
    fail(["Not a git repository. Re-run with --force to move without git."]);
  }
  if (dirty) {
    fail([
      "Working tree is not clean. Commit or stash first, so this commit is moves only.",
      "(--force skips this check.)",
    ]);
  }
}

for (const [from, to] of moves) {
  fs.mkdirSync(path.dirname(path.join(ROOT, to)), { recursive: true });
  try {
    execFileSync("git", ["mv", from, to], { stdio: "pipe" });
  } catch {
    fs.renameSync(path.join(ROOT, from), path.join(ROOT, to));
  }
}

for (const [file, text] of outputs) {
  fs.writeFileSync(path.join(ROOT, file), text);
}

// Remove folders the move emptied.
const oldDirs = new Set([...moves.keys()].map((f) => path.posix.dirname(f)));
for (const start of oldDirs) {
  let dir = start;
  while (dir.startsWith("src/") && dir !== "src") {
    const full = path.join(ROOT, dir);
    if (!fs.existsSync(full) || fs.readdirSync(full).length > 0) break;
    fs.rmdirSync(full);
    dir = path.posix.dirname(dir);
  }
}

// Keep the triage decisions attached to their files.
const triagePath = path.join(ROOT, "scripts", "triage.json");
if (fs.existsSync(triagePath)) {
  const table = JSON.parse(fs.readFileSync(triagePath, "utf8"));
  const next = {};
  let renamed = 0;
  for (const [key, value] of Object.entries(table)) {
    const target = moves.get(key);
    if (target) renamed++;
    next[target ?? key] = value;
  }
  if (renamed) {
    fs.writeFileSync(triagePath, `${JSON.stringify(next, null, 2)}\n`);
    console.log(`\nUpdated ${renamed} keys in scripts/triage.json`);
  }
}

console.log(`\nMoved ${moves.size} files, rewrote ${rewrites.length} imports.`);
console.log(`Next:`);
console.log(`  npx tsc --noEmit; npm run lint; npm test; npm run ledger`);
console.log(`  git add -A; git commit -m "refactor(r2): move ${BUCKET}"`);
