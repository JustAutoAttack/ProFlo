import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, sep } from "node:path";

const ROOT = join("src", "features");
const edges = new Map();

function scan(path) {
  const from = path.split(sep)[2]; // src / features / <feature> / ...
  if (!edges.has(from)) edges.set(from, new Set());
  const text = readFileSync(path, "utf8");
  for (const match of text.matchAll(
    /(?:from|import)\s*["']@\/features\/([^/"']+)/g,
  )) {
    if (match[1] !== from) edges.get(from).add(match[1]);
  }
}

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(ts|tsx)$/.test(name)) scan(path);
  }
}

walk(ROOT);

const state = new Map(); // 1 = on the current path, 2 = finished
const stack = [];
const cycles = new Set();

function visit(node) {
  state.set(node, 1);
  stack.push(node);
  for (const next of edges.get(node) ?? []) {
    if (state.get(next) === 1) {
      cycles.add([...stack.slice(stack.indexOf(next)), next].join(" -> "));
    } else if (!state.has(next)) {
      visit(next);
    }
  }
  stack.pop();
  state.set(node, 2);
}

for (const node of edges.keys()) if (!state.has(node)) visit(node);

if (cycles.size > 0) {
  console.error("Feature cycles found:");
  for (const cycle of cycles) console.error(`  ${cycle}`);
  process.exit(1);
}
console.log(`No feature cycles (${edges.size} features checked).`);
