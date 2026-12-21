// Usage:
//   node scripts/ledger.mjs           frontend (src/)         -> docs/rework-ledger.md
//   node scripts/ledger.mjs --rust    backend (src-tauri/src) -> docs/rework-ledger-rust.md
// The ledger is generated. Triage decisions live in scripts/triage.json: edit that, not the markdown.
//
// triage.json maps a path (or a folder prefix ending in "/") to:
//   triage     Keep | Fence | Cut | Review
//   note       free text
//   exempt     true to skip size and split checks (vendored code)
//   exception  a reason; records an accepted size exception
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const RUST = process.argv.includes("--rust");
const SCAN = RUST ? "src-tauri/src" : "src";
const OUT = path.join(
  ROOT,
  "docs",
  RUST ? "rework-ledger-rust.md" : "rework-ledger.md",
);
const TRIAGE_FILE = path.join(ROOT, "scripts", "triage.json");

const LIMIT_COMPONENT = 250; // .tsx
const LIMIT_OTHER = 400; // other ts, and rs (non-test lines)
const HELPER_MAX = 40; // a second component shorter than this may stay in its host file

const TRIAGE_VALUES = ["Keep", "Fence", "Cut", "Review"];

const SKIP_DIRS = new Set([
  "node_modules",
  "dist",
  "target",
  "gen",
  ".git",
  ".change_backup",
  ".proflo-backup",
  "__snapshots__",
]);

/** Entry points and ambient files: never reported as orphans. */
const ENTRY = new Set([
  "src/main.tsx",
  "src/test-setup.ts",
  "src/vite-env.d.ts",
]);

// ---------- files ----------
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");

const files = walk(path.join(ROOT, SCAN))
  .filter((f) => (RUST ? /\.rs$/ : /\.(ts|tsx)$/).test(f))
  .map(rel)
  .sort();

const fileSet = new Set(files);

const isTest = (f) =>
  /\.test\.(ts|tsx)$/.test(f) || f.endsWith("test-setup.ts");

/** The layer a file belongs to, for the cross-layer count. */
function layerOf(file) {
  const parts = file.split("/");
  if (RUST) return parts[2] ?? "root";
  if (parts[1] === "engine")
    return `engine/${parts[2] ?? ""}`.replace(/\/$/, "");
  if (parts[1] === "features")
    return `features/${parts[2] ?? ""}`.replace(/\/$/, "");
  return parts[1] ?? "root";
}

// ---------- triage decisions ----------
const table = fs.existsSync(TRIAGE_FILE)
  ? JSON.parse(fs.readFileSync(TRIAGE_FILE, "utf8"))
  : {};

for (const [key, value] of Object.entries(table)) {
  if (value.triage && !TRIAGE_VALUES.includes(value.triage)) {
    throw new Error(
      `triage.json: "${key}" has unknown triage "${value.triage}"`,
    );
  }
}

const prefixKeys = Object.keys(table)
  .filter((k) => k.endsWith("/"))
  .sort((a, b) => b.length - a.length);

/** Folder decision first, then the file's own decision on top. */
function decisionFor(file) {
  const dir = prefixKeys.find((k) => file.startsWith(k));
  return { ...(dir ? table[dir] : {}), ...(table[file] ?? {}) };
}

const staleKeys = Object.keys(table)
  .filter((k) => k.startsWith(`${SCAN}/`))
  .filter((k) =>
    k.endsWith("/") ? !files.some((f) => f.startsWith(k)) : !fileSet.has(k),
  );

// ---------- import graph (TS only) ----------
const IMPORT_RE =
  /(?:import|export)\s+(?:[^"'`]*?\s+from\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;

function resolveImport(fromFile, spec) {
  let base;
  if (spec.startsWith("@/")) base = "src/" + spec.slice(2);
  else if (spec.startsWith(".")) {
    base = path.posix.normalize(
      path.posix.join(path.posix.dirname(fromFile), spec),
    );
  } else return null;
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}/index.ts`,
    `${base}/index.tsx`,
  ];
  return candidates.find((c) => fileSet.has(c)) ?? null;
}

const importers = new Map(files.map((f) => [f, new Set()]));
const usesIpc = new Set();
let internalImports = 0;
let unresolved = 0;

if (!RUST) {
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    for (const match of text.matchAll(IMPORT_RE)) {
      const spec = match[1] ?? match[2];
      if (!spec.startsWith("@/") && !spec.startsWith(".")) continue;
      const target = resolveImport(file, spec);
      if (!target) {
        if (!/\.(css|json|md|png|svg)$/.test(spec)) unresolved++;
        continue;
      }
      if (target === file) continue;
      importers.get(target).add(file);
      internalImports++;
      if (target.startsWith("src/ipc/") && !file.startsWith("src/ipc/")) {
        usesIpc.add(file);
      }
    }
  }
}

// ---------- component analysis (.tsx) ----------
/**
 * Finds top-level components and how many lines each one spans (up to the next
 * top-level declaration). Heuristic, so treat the result as a prompt to look.
 */
function analyzeComponents(lines, defaultName) {
  const starts = [];
  lines.forEach((line, i) => {
    if (
      /^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function|const|let|var|class|type|interface|enum)\b/.test(
        line,
      ) ||
      /^export\s+(?:default|\{|\*)/.test(line)
    ) {
      starts.push(i);
    }
  });

  const comps = [];
  starts.forEach((start, k) => {
    const end = starts[k + 1] ?? lines.length;
    const m =
      /^(export\s+)?(default\s+)?(?:async\s+)?(?:function\s+([A-Z]\w*)\s*[(<]|const\s+([A-Z]\w*)\b)/.exec(
        lines[start],
      );
    if (!m) return;
    const name = m[3] ?? m[4];
    if (m[4]) {
      // A PascalCase const only counts when it is a function.
      const head = lines.slice(start, Math.min(start + 4, end)).join(" ");
      if (!/[a-z]/.test(name)) return;
      if (!/=>|\bfunction\b|\bmemo\(|forwardRef\(/.test(head)) return;
    }
    comps.push({
      name,
      exported: Boolean(m[1]),
      isDefault: Boolean(m[2]) || name === defaultName,
      span: end - start,
    });
  });
  return comps;
}

const FN_EXPORT_RE =
  /^export\s+(?:async\s+)?function\s+([a-z]\w*)|^export\s+const\s+([a-z]\w*)\s*(?::[^=\n]+)?=\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*(?::[^=\n]+)?=>/gm;

function rustNonTestLines(lines) {
  const i = lines.findIndex((l) => /^\s*#\[cfg\(test\)\]/.test(l));
  return i === -1 ? lines.length : i;
}

// ---------- rows ----------
const rows = files.map((file) => {
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split("\n");
  const loc = lines.length;
  const code = RUST ? rustNonTestLines(lines) : loc;
  const decision = decisionFor(file);
  const test = !RUST && isTest(file);
  const exempt = test || Boolean(decision.exempt);
  const limit = file.endsWith(".tsx") ? LIMIT_COMPONENT : LIMIT_OTHER;

  const flags = [];
  let r1 = false; // needs a split
  let soft = false; // worth a look while we are in the file

  if (!exempt && code > limit) {
    if (decision.exception) {
      flags.push(`over ${limit} (exception)`);
    } else {
      flags.push(`over ${limit}`);
      r1 = true;
    }
  }

  if (!RUST && file.endsWith(".tsx") && !test) {
    const defaultName = /^export\s+default\s+([A-Z]\w*)\s*;?\s*$/m.exec(
      text,
    )?.[1];
    const comps = analyzeComponents(lines, defaultName);

    if (!/<\/|\/>/.test(text)) flags.push("no-jsx");

    if (!exempt && comps.length > 0) {
      if (comps.length > 1) {
        const base = path.posix.basename(file, ".tsx").toLowerCase();
        const primary =
          comps.find((c) => c.isDefault) ??
          comps.find((c) => c.name.toLowerCase() === base) ??
          comps.reduce((a, b) => (b.span > a.span ? b : a));
        const extra = comps.filter(
          (c) => c !== primary && (c.exported || c.span >= HELPER_MAX),
        );
        if (extra.length) {
          const shown = extra
            .slice(0, 3)
            .map((c) => `${c.name}(${c.span})`)
            .join(", ");
          flags.push(`split: ${shown}${extra.length > 3 ? ", ..." : ""}`);
          r1 = true;
        }
      }

      const fnNames = [...text.matchAll(FN_EXPORT_RE)].map((m) => m[1] ?? m[2]);
      if (fnNames.length) {
        flags.push(
          `fn-in-tsx: ${fnNames.slice(0, 4).join(", ")}${fnNames.length > 4 ? ", ..." : ""}`,
        );
        soft = true;
      }
    }

    if (usesIpc.has(file)) flags.push("ipc");
  }

  // Importers from non-test files only, so a module used only by its test is an orphan.
  const real = RUST ? null : [...importers.get(file)].filter((f) => !isTest(f));
  const count = real ? String(real.length) : "-";
  const myLayer = layerOf(file);
  const cross = real
    ? String(real.filter((f) => layerOf(f) !== myLayer).length)
    : "-";

  const note = [
    decision.note,
    decision.exception ? `Exception: ${decision.exception}` : "",
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\|/g, "\\|");

  return {
    file,
    loc,
    code,
    flags,
    count,
    cross,
    triage: decision.triage ?? "Keep",
    note,
    r1,
    soft,
  };
});

// ---------- write ledger ----------
const header = [
  RUST ? "# Rework Ledger (Rust)" : "# Rework Ledger (Frontend)",
  "",
  `_Generated ${new Date().toISOString()} by scripts/ledger.mjs. Do not edit: decisions live in scripts/triage.json._`,
  "",
  `Limits: .tsx ${LIMIT_COMPONENT} lines, other TS and Rust (non-test lines) ${LIMIT_OTHER}. Tests are exempt. A second component under ${HELPER_MAX} lines may stay in its host file.`,
  "Importers count non-test files only. Cross-layer counts importers in a different top-level layer.",
  "Flags: over N = size limit; split = secondary components worth their own file; fn-in-tsx = exported non-component functions inside a component file; ipc = component imports src/ipc (R4 baseline); no-jsx = .tsx with no JSX (rename to .ts in R2).",
  "Triage: Keep, Fence (moves as-is, not reworked), Cut (delete), Review (undecided).",
  "",
  "| File | LOC | Non-test LOC | Flags | Importers | Cross-layer | Triage | Note |",
  "| --- | ---: | ---: | --- | ---: | ---: | --- | --- |",
];

const body = rows.map(
  (r) =>
    `| \`${r.file}\` | ${r.loc} | ${r.code} | ${r.flags.join("; ") || "-"} | ${r.count} | ${r.cross} | ${r.triage} | ${r.note} |`,
);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, [...header, ...body, ""].join("\n"));

// ---------- summary ----------
const live = (r) => r.triage === "Keep" || r.triage === "Review";
const tag = (r) => (r.triage === "Keep" ? "" : `  <${r.triage}>`);

console.log(`Scope: ${SCAN}`);
console.log(`Files: ${rows.length}`);
if (!RUST) {
  console.log(
    `Internal TS imports resolved: ${internalImports} (unresolved relative/alias imports: ${unresolved})`,
  );
}
console.log(
  `Triage: ${TRIAGE_VALUES.map((t) => `${t}=${rows.filter((r) => r.triage === t).length}`).join(", ")}`,
);

const worklist = rows
  .filter((r) => r.r1 && live(r))
  .sort((a, b) => b.code - a.code);
console.log(`\nR1 worklist (${worklist.length}):`);
for (const r of worklist) {
  console.log(
    `  ${String(r.code).padStart(5)}  ${r.file}  [${r.flags.join("; ")}]${tag(r)}`,
  );
}

const fenced = rows.filter((r) => r.r1 && !live(r));
if (fenced.length) {
  console.log(`\nFlagged but Fence/Cut, so left alone (${fenced.length}):`);
  for (const r of fenced) console.log(`  ${r.file}${tag(r)}`);
}

if (!RUST) {
  const soft = rows.filter((r) => r.soft && !r.r1 && live(r));
  console.log(`\nSoft R1 (exported functions inside .tsx) (${soft.length}):`);
  for (const r of soft) {
    console.log(
      `  ${r.file}  [${r.flags.filter((f) => f.startsWith("fn-in-tsx")).join("")}]`,
    );
  }

  const ipc = rows.filter((r) => r.flags.includes("ipc"));
  console.log(`\nComponents importing src/ipc, R4 baseline (${ipc.length}):`);
  for (const r of ipc) console.log(`  ${r.file}${tag(r)}`);

  const noJsx = rows.filter((r) => r.flags.includes("no-jsx"));
  console.log(
    `\n.tsx files with no JSX, rename candidates for R2 (${noJsx.length}):`,
  );
  for (const r of noJsx) console.log(`  ${r.file}`);

  const orphans = rows.filter(
    (r) => !ENTRY.has(r.file) && !isTest(r.file) && r.count === "0",
  );
  console.log(`\nOrphans (${orphans.length}):`);
  for (const r of orphans) console.log(`  ${r.file}${tag(r)}`);
}

const cuts = rows.filter((r) => r.triage === "Cut");
if (cuts.length) {
  console.log(`\nPending cuts (${cuts.length}):`);
  for (const r of cuts) console.log(`  ${r.file}`);
}

if (staleKeys.length) {
  console.log(`\nStale triage.json keys (no such file):`);
  for (const k of staleKeys) console.log(`  ${k}`);
}

console.log(`\nLedger written to ${rel(OUT)}`);
