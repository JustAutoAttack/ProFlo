#!/usr/bin/env node
// R2 mover: pure moves plus import rewrites, one set per commit.
//
//   node scripts/move.mjs <set>            dry run
//   node scripts/move.mjs <set> --apply    git mv, rewrite imports, update triage.json
//
// "@/x" stays an alias, "./x" stays relative.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const DIR = fs.existsSync("src/modules") ? "src/modules" : "src/features";

// [from, to]. A trailing "/" moves a whole folder.
const SETS = {
  // Optional rename. Run first if you want it.
  modules: [["src/features/", "src/modules/"]],
  // Run after the two R1 split commits.
  actions: [
    [
      "safety/trash/moveContentsOut.ts",
      "organization/spaces/moveContentsOut.ts",
    ],
    [
      "organization/spaces/arrangeSelection.ts",
      "organization/auto-layout/arrangeSelection.ts",
    ],
    [
      "organization/spaces/transformSelection.ts",
      "editing/transform/transformSelection.ts",
    ],
  ].map((pair) => pair.map((p) => `${DIR}/${p}`)),
};

const [name, flag] = process.argv.slice(2);
const APPLY = flag === "--apply";

function fail(message) {
  console.error(message);
  process.exit(1);
}
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });

if (!SETS[name])
  fail(
    `Usage: node scripts/move.mjs <${Object.keys(SETS).join("|")}> [--apply]`,
  );

const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`],
    );
const files = walk("src");
const oldSet = new Set(files);

const moves = new Map();
for (const [from, to] of SETS[name]) {
  const hits = from.endsWith("/")
    ? files.filter((f) => f.startsWith(from))
    : files.filter((f) => f === from);
  if (!hits.length) fail(`Not found, nothing done: ${from}`);
  for (const hit of hits) {
    const target = to + hit.slice(from.length);
    if (oldSet.has(target)) fail(`Would overwrite, nothing done: ${target}`);
    moves.set(hit, target);
  }
}
const moved = (f) => moves.get(f) ?? f;
const newSet = new Set(files.map(moved));

const SUFFIXES = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];
function resolve(importer, spec, set) {
  let base;
  if (spec.startsWith("@/")) base = `src/${spec.slice(2)}`;
  else if (spec.startsWith("."))
    base = path.posix.join(path.posix.dirname(importer), spec);
  else return null;
  for (const suffix of SUFFIXES) {
    if (set.has(base + suffix)) return { target: base + suffix, suffix };
  }
  return null;
}

function specFor(alias, importer, target, suffix) {
  let p = target;
  if (suffix.startsWith("/index")) p = path.posix.dirname(p);
  else if (suffix) p = p.slice(0, -suffix.length);
  if (alias) return `@/${p.slice("src/".length)}`;
  const r = path.posix.relative(path.posix.dirname(importer), p) || ".";
  return r.startsWith(".") ? r : `./${r}`;
}

// from "x", import "x", import("x"), require("x"), vi.mock("x")
const SPEC =
  /(\bfrom\s*|\bimport\s*\(?\s*|\b(?:require|vi\.(?:mock|doMock|importActual|importMock|unmock))\s*\(\s*)(["'])([^"'\n]+)\2/g;

const outputs = new Map();
const rewrites = [];
for (const file of files.filter((f) => /\.tsx?$/.test(f))) {
  const original = fs.readFileSync(file, "utf8");
  const text = original.replace(SPEC, (whole, pre, quote, spec) => {
    const hit = resolve(file, spec, oldSet);
    if (!hit) return whole;
    const target = moved(hit.target);
    const alias = spec.startsWith("@/");
    if (target === hit.target && (alias || moved(file) === file)) return whole;
    const next = specFor(alias, moved(file), target, hit.suffix);
    if (next === spec) return whole;
    if (resolve(moved(file), next, newSet)?.target !== target) {
      fail(`Bad rewrite, nothing done: ${file}: ${spec} -> ${next}`);
    }
    rewrites.push(`${moved(file)}: ${spec} -> ${next}`);
    return `${pre}${quote}${next}${quote}`;
  });
  if (text !== original) outputs.set(moved(file), text);
}

console.log(`Moves (${moves.size}):`);
for (const [from, to] of moves) console.log(`  ${from} -> ${to}`);
console.log(`\nRewrites (${rewrites.length}):`);
for (const r of rewrites) console.log(`  ${r}`);

if (!APPLY) {
  console.log("\nDry run. Add --apply to do it.");
  process.exit(0);
}
if (git("status", "--porcelain").trim()) fail("\nCommit or stash first.");

for (const [from, to] of moves) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  git("mv", from, to);
}
for (const [file, text] of outputs) fs.writeFileSync(file, text);

const triage = "scripts/triage.json";
if (fs.existsSync(triage)) {
  const table = JSON.parse(fs.readFileSync(triage, "utf8"));
  if (Object.keys(table).some((key) => moves.has(key))) {
    const next = Object.fromEntries(
      Object.entries(table).map(([k, v]) => [moved(k), v]),
    );
    fs.writeFileSync(triage, `${JSON.stringify(next, null, 2)}\n`);
  }
}
console.log(
  "\nDone. Next: npx tsc --noEmit && npm run lint && npm test && npm run ledger",
);
