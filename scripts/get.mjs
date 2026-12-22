#!/usr/bin/env node
// Bundles the backend (plus the TS IPC layer that calls it) into Markdown.
// Usage, from anywhere inside the repo:
//   node scripts/bundle-backend.mjs            code only
//   node scripts/bundle-backend.mjs --checks   also run cargo test and clippy

import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_PART_CHARS = 350_000;
const CHECK_TAIL_LINES = 150;

const ROOTS = [
  "src-tauri/Cargo.toml",
  "src-tauri/build.rs",
  "src-tauri/tauri.conf.json",
  "src-tauri/tauri.macos.conf.json",
  "src-tauri/capabilities",
  "src-tauri/migrations",
  "src-tauri/src",
  "src-tauri/tests",
  "src/ipc",
];

const LANGUAGES = {
  ".rs": "rust",
  ".ts": "ts",
  ".tsx": "tsx",
  ".toml": "toml",
  ".json": "json",
  ".sql": "sql",
};

function findRepoRoot() {
  let dir = fileURLToPath(new URL(".", import.meta.url));
  while (!existsSync(join(dir, "src-tauri"))) {
    const parent = join(dir, "..");
    if (parent === dir) {
      if (existsSync(join(process.cwd(), "src-tauri"))) return process.cwd();
      throw new Error(
        "Could not find src-tauri. Run this from the repository root.",
      );
    }
    dir = parent;
  }
  return dir;
}

const root = findRepoRoot();
const toPosix = (path) => relative(root, path).split(sep).join("/");

function walk(path) {
  if (!existsSync(path)) return [];
  if (statSync(path).isFile()) return [path];
  return readdirSync(path)
    .sort()
    .flatMap((name) => walk(join(path, name)));
}

function git(...args) {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  } catch {
    return "unavailable";
  }
}

function fenceFor(text) {
  const runs = text.match(/`{3,}/g) ?? [];
  const longest = runs.reduce((max, run) => Math.max(max, run.length), 2);
  return "`".repeat(longest + 1);
}

function readSource(path) {
  const text = readFileSync(path, "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\n$/, "");
  return {
    path: toPosix(path),
    text,
    lines: text === "" ? 0 : text.split("\n").length,
  };
}

function renderFile({ path, text, lines }) {
  const fence = fenceFor(text);
  const language = LANGUAGES[extname(path)] ?? "";
  return `## ${path} (${lines} lines)\n\n${fence}${language}\n${text}\n${fence}\n`;
}

function runCheck(args) {
  const command = `cargo ${args.join(" ")}`;
  console.log(`Running ${command} ...`);
  const result = spawnSync("cargo", args, {
    cwd: join(root, "src-tauri"),
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const output = result.error
    ? result.error.message
    : `${result.stdout}\n${result.stderr}`
        .trim()
        .split("\n")
        .slice(-CHECK_TAIL_LINES)
        .join("\n");
  const fence = fenceFor(output);
  return `## ${command} (exit ${result.status ?? "not run"})\n\n${fence}text\n${output}\n${fence}\n`;
}

function buildHeader(files) {
  const table = [...files]
    .sort((a, b) => b.lines - a.lines)
    .map((file) => `| ${file.path} | ${file.lines} |`)
    .join("\n");
  const changes = git("status", "--short") || "clean";
  return [
    "# Backend bundle",
    "",
    `Commit: ${git("rev-parse", "HEAD")}`,
    "",
    "Working tree:",
    "",
    "```text",
    changes,
    "```",
    "",
    "## Line counts",
    "",
    "| File | Lines |",
    "| --- | --- |",
    table,
    "",
  ].join("\n");
}

function splitIntoParts(sections) {
  const parts = [];
  let current = "";
  for (const section of sections) {
    if (current && current.length + section.length > MAX_PART_CHARS) {
      parts.push(current);
      current = "";
    }
    current += `${section}\n`;
  }
  if (current) parts.push(current);
  return parts;
}

function removeOldBundles() {
  for (const name of readdirSync(root)) {
    if (/^backend-bundle(-\d+)?\.md$/.test(name)) rmSync(join(root, name));
  }
}

function main() {
  const files = ROOTS.flatMap((entry) => walk(join(root, entry)))
    .filter((path) => extname(path) in LANGUAGES)
    .map(readSource);

  const checks = process.argv.includes("--checks")
    ? [runCheck(["test"]), runCheck(["clippy", "--all-targets"])]
    : [];

  const parts = splitIntoParts([
    buildHeader(files),
    ...checks,
    ...files.map(renderFile),
  ]);

  removeOldBundles();
  parts.forEach((content, index) => {
    const suffix = parts.length > 1 ? `-${index + 1}` : "";
    const name = `backend-bundle${suffix}.md`;
    writeFileSync(join(root, name), content);
    console.log(`Wrote ${name} (${Math.round(content.length / 1024)} KB)`);
  });

  const totalLines = files.reduce((sum, file) => sum + file.lines, 0);
  console.log(`Bundled ${files.length} files, ${totalLines} lines.`);
}

main();
