// repair2.mjs — run from repo root: node repair2.mjs
import { readFileSync, writeFileSync } from "node:fs";
const p = "eslint.config.js";
let cfg = readFileSync(p, "utf8");

// Show the bad area
const lines = cfg.split("\n");
console.log("--- lines 28..44 ---");
lines.slice(27, 44).forEach((l, i) => console.log(`${28 + i}: ${l}`));

// Replace the whole insideEngine helper with a template-literal-free version
cfg = cfg.replace(
  /const insideEngine = \(message, \.\.\.names\) => \(\{[\s\S]*?\n\}\);/,
  `const insideEngine = (message, ...names) => ({
  group: names.flatMap((name) => ["@/engine/" + name, "@/engine/" + name + "/**"]),
  message,
});`,
);

writeFileSync(p, cfg);
console.log("--- after ---");
readFileSync(p, "utf8")
  .split("\n")
  .slice(27, 44)
  .forEach((l, i) => console.log(`${28 + i}: ${l}`));
