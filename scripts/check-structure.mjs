#!/usr/bin/env node
// Fails if modules in src/modules import each other in a cycle. Tests are ignored.
// Usage: node scripts/check-structure.mjs
import { readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";

const ROOT = "src/modules";
const edges = new Map(); // module -> Map(imported module -> files that import it)

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`],
  );

/** The module a path under src/modules belongs to, or undefined. */
const moduleOf = (path) =>
  path.startsWith(`${ROOT}/`) ? path.split("/")[2] : undefined;

function target(file, spec) {
  if (spec.startsWith("@/")) return moduleOf(`src/${spec.slice(2)}`);
  if (spec.startsWith(".")) {
    return moduleOf(posix.join(posix.dirname(file), spec));
  }
}

for (const file of walk(ROOT)) {
  if (!/\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file)) continue;
  const from = moduleOf(file);
  if (!edges.has(from)) edges.set(from, new Map());
  const text = readFileSync(file, "utf8");
  for (const [, spec] of text.matchAll(
    /(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"'\n]+)["']/g,
  )) {
    const to = target(file, spec);
    if (!to || to === from) continue;
    const files = edges.get(from).get(to) ?? new Set();
    edges.get(from).set(to, files.add(file));
  }
}

function reaches(start, goal, seen = new Set()) {
  if (start === goal) return true;
  seen.add(start);
  return [...(edges.get(start)?.keys() ?? [])].some(
    (next) => !seen.has(next) && reaches(next, goal, seen),
  );
}

// An import is part of a cycle if the imported module leads back to the importer
const cyclic = [];
for (const [from, targets] of edges) {
  for (const [to, files] of targets) {
    if (reaches(to, from)) cyclic.push({ from, to, files });
  }
}

if (cyclic.length > 0) {
  console.error("Imports that form module cycles:");
  for (const { from, to, files } of cyclic) {
    console.error(`\n  ${from} -> ${to}`);
    for (const file of files) console.error(`    ${file}`);
  }
  process.exit(1);
}
console.log(`No module cycles (${edges.size} modules checked).`);
