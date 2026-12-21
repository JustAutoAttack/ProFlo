#!/usr/bin/env node
// Collects source files into bundle.txt, to attach to a chat.
//   node scripts/bundle.mjs <file or folder>... [--deps]
// --deps also adds the files they import from the same module.
import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { posix } from "node:path";

const args = process.argv.slice(2);
const deps = args.includes("--deps");
const inputs = args
  .filter((a) => a !== "--deps")
  .map((a) => a.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/$/, ""));

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!inputs.length)
  fail("Usage: node scripts/bundle.mjs <file or folder>... [--deps]");

const walk = (path) => {
  if (!existsSync(path)) fail(`Not found: ${path}`);
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path)
    .filter((name) => name !== "__snapshots__")
    .flatMap((name) => walk(`${path}/${name}`));
};

const files = new Set(inputs.flatMap(walk));

if (deps) {
  const moduleOf = (path) => path.match(/^src\/modules\/[^/]+\//)?.[0];
  for (const file of [...files]) {
    const home = moduleOf(file);
    if (!home) continue;
    const text = readFileSync(file, "utf8");
    for (const [, spec] of text.matchAll(
      /(?:\bfrom|\bimport)\s*["']([^"'\n]+)["']/g,
    )) {
      let base;
      if (spec.startsWith("@/")) base = `src/${spec.slice(2)}`;
      else if (spec.startsWith("."))
        base = posix.join(posix.dirname(file), spec);
      else continue;
      const hit = ["", ".ts", ".tsx", "/index.ts"]
        .map((suffix) => base + suffix)
        .find((p) => existsSync(p) && statSync(p).isFile());
      if (hit && moduleOf(hit) === home) files.add(hit);
    }
  }
}

const parts = [...files].map((file) => {
  const text = readFileSync(file, "utf8").trimEnd();
  console.log(`  ${file} (${text.split("\n").length} lines)`);
  return `===== ${file} =====\n${text}\n`;
});
writeFileSync("bundle.txt", parts.join("\n"));
console.log(`Wrote ${files.size} files to bundle.txt`);
