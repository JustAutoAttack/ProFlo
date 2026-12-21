#!/usr/bin/env node
// scripts/index-codebase.mjs
// Indexes TS/TSX + Rust sources: exports, imports, LOC, and file role.
// Usage: node scripts/index-codebase.mjs [--json] [--root src]

import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd();
const ARGS = new Set(process.argv.slice(2));
const SCAN_DIRS = ["src", "src-tauri/src"];
const SKIP = new Set([
  "node_modules",
  "target",
  "dist",
  "build",
  ".git",
  "gen",
  "migrations",
  "__snapshots__",
]);
const CODE_EXT = new Set([".ts", ".tsx", ".rs"]);

// ---------- walking ----------
async function* walk(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (SKIP.has(e.name)) continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) yield* walk(full);
    else if (CODE_EXT.has(extname(e.name))) yield full;
  }
}

// ---------- TS/TSX parsing (regex-based, no deps) ----------
const TS_EXPORT_PATTERNS = [
  // export function Foo / export async function Foo
  /^\s*export\s+(?:async\s+)?function\s+(\w+)/gm,
  // export const Foo = ... / export let Foo
  /^\s*export\s+(?:const|let|var)\s+(\w+)/gm,
  // export class Foo
  /^\s*export\s+class\s+(\w+)/gm,
  // export type Foo / export interface Foo
  /^\s*export\s+(?:type|interface|enum)\s+(\w+)/gm,
  // export { a, b as c }
  /^\s*export\s*\{([^}]+)\}/gm,
];
const TS_REEXPORT = /^\s*export\s+(?:\*|\{[^}]*\})\s+from\s+['"]([^'"]+)['"]/gm;
const TS_IMPORT =
  /^\s*import\s+(?:type\s+)?(?:[\s\S]*?)\s+from\s+['"]([^'"]+)['"]/gm;
const TS_DYNAMIC_IMPORT = /import\(\s*['"]([^'"]+)['"]\s*\)/gm;

function parseTs(src) {
  const exports = new Set();
  for (const re of TS_EXPORT_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src))) {
      const group = m[1];
      if (group.includes(",")) {
        for (const part of group.split(",")) {
          const name = part
            .trim()
            .split(/\s+as\s+/)
            .pop()
            ?.trim();
          if (name) exports.add(name);
        }
      } else {
        exports.add(group.trim());
      }
    }
  }
  const imports = new Set();
  const reexports = new Set();
  for (const re of [TS_IMPORT, TS_DYNAMIC_IMPORT]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src))) imports.add(m[1]);
  }
  TS_REEXPORT.lastIndex = 0;
  let m;
  while ((m = TS_REEXPORT.exec(src))) reexports.add(m[1]);

  // crude "role" heuristics from filename + top comment
  const firstComment = src.match(/^\s*(?:\/\/|\/\*)\s*(.+)/);
  const role = firstComment ? firstComment[1].trim().slice(0, 80) : null;

  return {
    exports: [...exports].sort(),
    imports: [...imports].sort(),
    reexports: [...reexports].sort(),
    role,
  };
}

// ---------- Rust parsing ----------
const RS_ITEM =
  /^\s*(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?(?:fn|struct|enum|trait|type|const|static|mod)\s+(\w+)/gm;
const RS_PUB =
  /^\s*pub(?:\([^)]*\))?\s+(?:async\s+)?(?:fn|struct|enum|trait|type|const|static)\s+(\w+)/gm;
const RS_USE = /^\s*use\s+([^;]+);/gm;
const RS_MOD = /^\s*(?:pub\s+)?mod\s+(\w+)\s*;/gm;

function parseRs(src) {
  const pub = new Set();
  const all = new Set();
  const uses = new Set();
  const mods = new Set();
  let m;
  RS_PUB.lastIndex = 0;
  while ((m = RS_PUB.exec(src))) pub.add(m[1]);
  RS_ITEM.lastIndex = 0;
  while ((m = RS_ITEM.exec(src))) all.add(m[1]);
  RS_USE.lastIndex = 0;
  while ((m = RS_USE.exec(src))) uses.add(m[1].trim());
  RS_MOD.lastIndex = 0;
  while ((m = RS_MOD.exec(src))) mods.add(m[1]);

  return {
    exports: [...pub].sort(),
    items: [...all].sort(),
    uses: [...uses].sort(),
    mods: [...mods].sort(),
  };
}

// ---------- domain classification ----------
function classify(relPath) {
  const p = relPath.replace(/\\/g, "/");
  if (p.startsWith("src-tauri/")) return "tauri (Rust)";
  if (p.startsWith("src/engine/")) return "engine";
  if (p.startsWith("src/stores/")) return "stores (state)";
  if (p.startsWith("src/model/")) return "model (domain logic)";
  if (p.startsWith("src/ipc/")) return "ipc (Tauri bridge)";
  if (p.startsWith("src/lib/")) return "lib (utils)";
  if (p.startsWith("src/components/")) return "components (shared UI)";
  if (p.startsWith("src/app/")) return "app (shell/status)";
  if (p.startsWith("src/features/details/")) return "feature: details panel";
  if (p.startsWith("src/features/tree/")) return "feature: tree";
  if (p.startsWith("src/features/workspaces/")) return "feature: workspaces";
  if (p.startsWith("src/features/organize/")) return "feature: organize";
  if (p.startsWith("src/features/backup/")) return "feature: backup";
  if (p.startsWith("src/features/settings/")) return "feature: settings";
  if (p.startsWith("src/features/context-menu/"))
    return "feature: context menu";
  if (p.startsWith("src/features/dashboard/")) return "feature: dashboard";
  if (p.startsWith("src/features/")) return "feature: other";
  if (p.endsWith(".test.ts") || p.endsWith(".test.tsx")) return "tests";
  return "other";
}

// ---------- main ----------
async function main() {
  const files = [];
  for (const dir of SCAN_DIRS) {
    for await (const f of walk(join(ROOT, dir))) files.push(f);
  }
  files.sort();

  const entries = [];
  for (const abs of files) {
    const rel = relative(ROOT, abs).replace(/\\/g, "/");
    const src = await readFile(abs, "utf8");
    const isTs = /\.tsx?$/.test(abs);
    const parsed = isTs ? parseTs(src) : parseRs(src);
    entries.push({
      path: rel,
      dir: dirname(rel),
      domain: classify(rel),
      loc: src.split("\n").length,
      lang: isTs ? "ts" : "rs",
      ...parsed,
    });
  }

  // group by domain + dir
  const byDomain = new Map();
  for (const e of entries) {
    if (!byDomain.has(e.domain)) byDomain.set(e.domain, []);
    byDomain.get(e.domain).push(e);
  }

  // dependency edges (ts only, rough)
  const tsPaths = new Set(
    entries.filter((e) => e.lang === "ts").map((e) => e.path),
  );
  const edges = [];
  for (const e of entries) {
    if (e.lang !== "ts") continue;
    for (const spec of [...(e.imports || []), ...(e.reexports || [])]) {
      if (!spec.startsWith(".")) continue;
      const base = join(dirname(e.path), spec);
      const candidates = [
        base,
        `${base}.ts`,
        `${base}.tsx`,
        join(base, "index.ts"),
        join(base, "index.tsx"),
      ];
      const hit = candidates.find((c) => tsPaths.has(c));
      if (hit) edges.push({ from: e.path, to: hit });
    }
  }

  // ---------- markdown output ----------
  const out = [];
  out.push("# Codebase Index");
  out.push("");
  out.push(
    `_Generated ${new Date().toISOString()} — ${entries.length} files, ${edges.length} internal imports._`,
  );
  out.push("");
  out.push("> Regenerate: `node scripts/index-codebase.mjs`");
  out.push("");

  const domainOrder = [...byDomain.keys()].sort();
  for (const domain of domainOrder) {
    const group = byDomain.get(domain);
    const totalLoc = group.reduce((a, b) => a + b.loc, 0);
    out.push(`## ${domain} — ${group.length} files, ${totalLoc} LOC`);
    out.push("");
    // group by directory
    const byDir = new Map();
    for (const e of group) {
      if (!byDir.has(e.dir)) byDir.set(e.dir, []);
      byDir.get(e.dir).push(e);
    }
    for (const dir of [...byDir.keys()].sort()) {
      out.push(`### \`${dir}\``);
      out.push("");
      for (const e of byDir
        .get(dir)
        .sort((a, b) => a.path.localeCompare(b.path))) {
        const name = e.path.split("/").pop();
        out.push(`- **\`${name}\`** (${e.loc} LOC)`);
        if (e.role) out.push(`  - ${e.role}`);
        const ex = e.exports || [];
        if (ex.length)
          out.push(`  - exports: ${ex.map((x) => `\`${x}\``).join(", ")}`);
        if (e.lang === "rs" && e.items?.length) {
          out.push(
            `  - items: ${e.items
              .slice(0, 20)
              .map((x) => `\`${x}\``)
              .join(", ")}`,
          );
        }
      }
      out.push("");
    }
  }

  // orphan / leaf analysis for TS
  const inbound = new Map();
  for (const edge of edges) {
    inbound.set(edge.to, (inbound.get(edge.to) || 0) + 1);
  }
  const tsEntries = entries.filter(
    (e) => e.lang === "ts" && !e.path.includes(".test."),
  );
  const orphans = tsEntries.filter(
    (e) =>
      !inbound.get(e.path) &&
      !e.path.endsWith("main.tsx") &&
      !e.path.endsWith("App.tsx"),
  );
  out.push("## Orphaned TS modules (no internal importers)");
  out.push("");
  out.push("_Candidates for dead-code review or entrypoints._");
  out.push("");
  for (const e of orphans.sort((a, b) => a.path.localeCompare(b.path))) {
    out.push(`- \`${e.path}\``);
  }
  out.push("");

  // high fan-in (refactor hotspots)
  out.push("## Refactor hotspots (most-imported TS modules)");
  out.push("");
  const fanin = [...inbound.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25);
  for (const [path, count] of fanin) {
    out.push(`- \`${path}\` — imported by ${count} files`);
  }
  out.push("");

  await writeFile(join(ROOT, "CODEBASE_INDEX.md"), out.join("\n"), "utf8");

  // ---------- JSON output ----------
  const json = {
    generatedAt: new Date().toISOString(),
    files: entries,
    edges,
    orphans: orphans.map((o) => o.path),
    fanin: Object.fromEntries(inbound),
  };
  await writeFile(
    join(ROOT, "codebase-index.json"),
    JSON.stringify(json, null, 2),
    "utf8",
  );

  console.log(
    `Indexed ${entries.length} files (${edges.length} internal edges). Wrote CODEBASE_INDEX.md + codebase-index.json`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
