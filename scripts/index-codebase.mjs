#!/usr/bin/env node
// Indexes TS/TSX and Rust sources: exports, imports, LOC and area.
// Usage: node scripts/index-codebase.mjs
// Writes CODEBASE_INDEX.md and codebase-index.json.

import { readdir, readFile, writeFile } from "node:fs/promises";
import { extname, join, posix, relative } from "node:path";

const ROOT = process.cwd();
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
const ENTRYPOINTS = new Set([
  "src/main.tsx",
  "src/test-setup.ts",
  "src/vite-env.d.ts",
]);

const isTest = (path) => /\.test\.tsx?$/.test(path);
const unique = (values) => [...new Set(values)].sort();
const matchAll = (src, re) => [...src.matchAll(re)].map((m) => m[1].trim());

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const found = await Promise.all(
    entries
      .filter((e) => !SKIP.has(e.name))
      .map((e) => {
        const full = join(dir, e.name);
        if (e.isDirectory()) return walk(full);
        return CODE_EXT.has(extname(e.name)) ? [full] : [];
      }),
  );
  return found.flat();
}

function parseTs(src) {
  const declared = matchAll(
    src,
    /^\s*export\s+(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:function|const|let|var|class|type|interface|enum)\s+(\w+)/gm,
  );
  const listed = matchAll(src, /^\s*export\s+(?:type\s+)?\{([^}]+)\}/gm)
    .flatMap((group) => group.split(","))
    .map((part) =>
      part
        .trim()
        .replace(/^type\s+/, "")
        .split(/\s+as\s+/)
        .pop(),
    )
    .filter(Boolean);
  // from "x", import "x", import("x"). Covers re-exports too.
  const imports = matchAll(
    src,
    /(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"'\n]+)["']/g,
  );
  const comment = src.match(/^\s*(?:\/\/+|\/\*+)[\s*]*([^\n]*)/);
  return {
    exports: unique([...declared, ...listed]),
    imports: unique(imports),
    role:
      comment?.[1]
        .replace(/\*\/.*$/, "")
        .trim()
        .slice(0, 80) || null,
  };
}

function parseRs(src) {
  const item =
    /^\s*(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?(?:fn|struct|enum|trait|type|const|static|mod)\s+(\w+)/gm;
  const pub =
    /^\s*pub(?:\([^)]*\))?\s+(?:async\s+)?(?:fn|struct|enum|trait|type|const|static)\s+(\w+)/gm;
  return {
    exports: unique(matchAll(src, pub)),
    items: unique(matchAll(src, item)),
    uses: unique(matchAll(src, /^\s*use\s+([^;]+);/gm)),
    mods: unique(matchAll(src, /^\s*(?:pub\s+)?mod\s+(\w+)\s*;/gm)),
  };
}

const AREAS = {
  app: "app (shell/status)",
  components: "components (shared UI)",
  engine: "engine",
  ipc: "ipc (Tauri bridge)",
  lib: "lib (utils)",
  model: "model (domain logic)",
  stores: "stores (state)",
};

function classify(path) {
  if (path.startsWith("src-tauri/")) return "tauri (Rust)";
  const [, top, name] = path.split("/");
  if (top === "modules") return `module: ${name}`;
  return AREAS[top] ?? "other";
}

/** Path of the TS file an import points at, or null for packages and assets. */
function resolve(from, spec, known) {
  let base;
  if (spec.startsWith("@/")) base = `src/${spec.slice(2)}`;
  else if (spec.startsWith(".")) base = posix.join(posix.dirname(from), spec);
  else return null;
  const suffixes = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];
  return suffixes.map((s) => base + s).find((p) => known.has(p)) ?? null;
}

async function main() {
  const found = await Promise.all(
    SCAN_DIRS.map((dir) => walk(join(ROOT, dir))),
  );
  const entries = [];
  for (const abs of found.flat()) {
    const path = relative(ROOT, abs).replace(/\\/g, "/");
    const src = await readFile(abs, "utf8");
    const lang = path.endsWith(".rs") ? "rs" : "ts";
    entries.push({
      path,
      dir: posix.dirname(path),
      domain: classify(path),
      loc: src.replace(/\n$/, "").split("\n").length,
      lang,
      ...(lang === "ts" ? parseTs(src) : parseRs(src)),
    });
  }
  entries.sort((a, b) => a.path.localeCompare(b.path));

  const ts = entries.filter((e) => e.lang === "ts");
  const known = new Set(ts.map((e) => e.path));
  const edges = ts.flatMap((e) =>
    unique(
      e.imports.map((spec) => resolve(e.path, spec, known)).filter(Boolean),
    ).map((to) => ({ from: e.path, to })),
  );

  // Like the ledger, only non-test importers count
  const inbound = new Map();
  for (const { from, to } of edges) {
    if (!isTest(from)) inbound.set(to, (inbound.get(to) ?? 0) + 1);
  }
  const orphans = ts
    .map((e) => e.path)
    .filter((p) => !isTest(p) && !ENTRYPOINTS.has(p) && !inbound.has(p));

  const generatedAt = new Date().toISOString();
  const out = [
    "# Codebase Index",
    "",
    `_Generated ${generatedAt}: ${entries.length} files, ${edges.length} internal imports._`,
    "",
    "> Regenerate: `node scripts/index-codebase.mjs`",
    "",
  ];
  const code = (names) => names.map((n) => `\`${n}\``).join(", ");

  for (const domain of unique(entries.map((e) => e.domain))) {
    const group = entries.filter((e) => e.domain === domain);
    const total = group.reduce((sum, e) => sum + e.loc, 0);
    out.push(`## ${domain} (${group.length} files, ${total} LOC)`, "");
    for (const dir of unique(group.map((e) => e.dir))) {
      out.push(`### \`${dir}\``, "");
      for (const e of group.filter((x) => x.dir === dir)) {
        out.push(`- **\`${posix.basename(e.path)}\`** (${e.loc} LOC)`);
        if (e.role) out.push(`  - ${e.role}`);
        if (e.exports.length) out.push(`  - exports: ${code(e.exports)}`);
        if (e.items?.length)
          out.push(`  - items: ${code(e.items.slice(0, 20))}`);
      }
      out.push("");
    }
  }

  out.push("## Orphaned TS modules (no non-test importers)", "");
  out.push(
    ...(orphans.length ? orphans.map((p) => `- \`${p}\``) : ["None."]),
    "",
  );
  out.push("## Refactor hotspots (most-imported TS modules)", "");
  const hotspots = [...inbound].sort((a, b) => b[1] - a[1]).slice(0, 25);
  out.push(
    ...hotspots.map(([p, n]) => `- \`${p}\`: imported by ${n} files`),
    "",
  );

  await writeFile(join(ROOT, "CODEBASE_INDEX.md"), out.join("\n"), "utf8");
  const json = {
    generatedAt,
    files: entries,
    edges,
    orphans,
    fanin: Object.fromEntries(inbound),
  };
  await writeFile(
    join(ROOT, "codebase-index.json"),
    JSON.stringify(json, null, 2),
    "utf8",
  );

  console.log(
    `Indexed ${entries.length} files, ${edges.length} internal imports, ${orphans.length} orphans.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
