import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);

interface Manifest {
  name?: string;
  bin?: string | Record<string, string>;
}

/** Directory of an installed dependency (works even when package.json is not exported). */
function packageDir(pkg: string): string {
  let dir = path.dirname(require.resolve(pkg));
  for (;;) {
    const manifestPath = path.join(dir, "package.json");
    if (existsSync(manifestPath)) {
      const manifest = JSON.parse(
        readFileSync(manifestPath, "utf8"),
      ) as Manifest;
      if (manifest.name === pkg) return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) throw new Error(`Cannot locate package ${pkg}`);
    dir = parent;
  }
}

/** Absolute path of a dependency's bin script (resolved from this package, not the project). */
function resolveBin(pkg: string, bin: string): string {
  const dir = packageDir(pkg);
  const manifest = JSON.parse(
    readFileSync(path.join(dir, "package.json"), "utf8"),
  ) as Manifest;
  const relative =
    typeof manifest.bin === "string" ? manifest.bin : manifest.bin?.[bin];
  if (!relative) throw new Error(`${pkg} has no bin "${bin}"`);
  return path.join(dir, relative);
}

export function runNodeBin(
  pkg: string,
  bin: string,
  args: readonly string[],
  cwd: string,
): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [resolveBin(pkg, bin), ...args], {
    cwd,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
  });
}
