// Zips the ProFlo source into proflo-code.zip.
// Run from the repository root:  node zip-code.mjs
// Includes uncommitted and untracked files; skips anything gitignored.
import { execFileSync } from "node:child_process";
import { existsSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const OUT = "proflo-code.zip";
const LIST = join(tmpdir(), "proflo-zip-files.txt");

const SKIP = [
  /^media\//,
  /^src-tauri\/(gen|target)\//,
  /(^|\/)\.env(\..+)?$/, // secrets
  /\.(pem|key|p12|pfx|zip|pflob|pflop|db|sqlite)$/i,
  /(^|\/)zip-code\.mjs$/,
];

if (!existsSync("src-tauri") || !existsSync("package.json")) {
  console.error("Run this from the repository root.");
  process.exit(1);
}

const files = execFileSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
)
  .split("\0")
  .filter((f) => f && existsSync(f) && !SKIP.some((re) => re.test(f)));

files.push(
  ...[".env.example"].filter((f) => existsSync(f) && !files.includes(f)),
);

writeFileSync(LIST, files.join("\n"));
rmSync(OUT, { force: true });

// bsdtar (built into Windows 10+ and macOS) writes zip files with -a.
// The full path on Windows avoids picking up Git's GNU tar, which can't.
const tar =
  process.platform === "win32"
    ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe")
    : "tar";

try {
  execFileSync(tar, ["-a", "-c", "-f", OUT, "-T", LIST], { stdio: "inherit" });
} finally {
  rmSync(LIST, { force: true });
}

const mb = (statSync(OUT).size / 1024 / 1024).toFixed(2);
console.log(`${OUT}: ${files.length} files, ${mb} MB`);
