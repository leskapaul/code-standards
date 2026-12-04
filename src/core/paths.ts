import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/** Nearest ancestor (or self) of `start` that contains a package.json. */
export function findProjectRoot(start: string): string {
  let dir = path.resolve(start);
  for (;;) {
    if (existsSync(path.join(dir, "package.json"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return path.resolve(start);
    dir = parent;
  }
}

/** Scratch directory for tool reports: node_modules/.cache when present, else the OS temp dir. */
export function makeScratchDir(root: string): string {
  const nodeModules = path.join(root, "node_modules");
  const base = existsSync(nodeModules)
    ? path.join(nodeModules, ".cache", "code-standards")
    : os.tmpdir();
  mkdirSync(base, { recursive: true });
  return mkdtempSync(path.join(base, "scan-"));
}
