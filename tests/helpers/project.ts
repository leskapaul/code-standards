import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

export const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..");
export const CLI = path.join(REPO_ROOT, "dist", "cli", "index.js");
const FIXTURES = path.join(REPO_ROOT, "tests", "fixtures");
const WORK = path.join(REPO_ROOT, "tests", ".work");

export interface CliResult {
  status: number | null;
  stdout: string;
  stderr: string;
  output: string;
}

export function runCli(cwd: string, args: readonly string[]): CliResult {
  const result = spawnSync(process.execPath, [CLI, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
  });
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
    output: `${result.stdout}\n${result.stderr}`,
  };
}

export interface BaselineJson {
  schemaVersion: number;
  eslint: Record<string, Record<string, number>>;
  oversizedFiles: Record<string, number>;
  jscpd: { maxPercentage: number; clones: Record<string, number> };
  depcruise: Record<string, number>;
  knip: Record<string, number>;
}

/** A disposable copy of a fixture project inside tests/.work (git-ignored). */
export class Project {
  readonly dir: string;

  constructor(fixture: string) {
    mkdirSync(WORK, { recursive: true });
    this.dir = mkdtempSync(path.join(WORK, `${fixture}-`));
    cpSync(path.join(FIXTURES, fixture), this.dir, { recursive: true });
    // Resolve @paul/code-standards to this repo, as an installed dependency would.
    const scope = path.join(this.dir, "node_modules", "@paul");
    mkdirSync(scope, { recursive: true });
    symlinkSync(REPO_ROOT, path.join(scope, "code-standards"), "dir");
  }

  run(...args: string[]): CliResult {
    return runCli(this.dir, args);
  }

  path(file: string): string {
    return path.join(this.dir, file);
  }

  exists(file: string): boolean {
    return existsSync(this.path(file));
  }

  read(file: string): string {
    return readFileSync(this.path(file), "utf8");
  }

  write(file: string, content: string): void {
    mkdirSync(path.dirname(this.path(file)), { recursive: true });
    writeFileSync(this.path(file), content);
  }

  append(file: string, content: string): void {
    this.write(file, this.read(file) + content);
  }

  replace(file: string, search: string, replacement: string): void {
    const content = this.read(file);
    if (!content.includes(search)) {
      throw new Error(`"${search}" not found in ${file}`);
    }
    this.write(file, content.replace(search, replacement));
  }

  remove(file: string): void {
    rmSync(this.path(file), { force: true });
  }

  baselineText(): string {
    return this.read(".standards/baseline.json");
  }

  baseline(): BaselineJson {
    return JSON.parse(this.baselineText()) as BaselineJson;
  }

  /** Every file (except node_modules) → content, for idempotency checks. */
  snapshot(): Map<string, string> {
    const files = new Map<string, string>();
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === "node_modules") continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else
          files.set(path.relative(this.dir, full), readFileSync(full, "utf8"));
      }
    };
    walk(this.dir);
    return files;
  }

  dispose(): void {
    rmSync(this.dir, { recursive: true, force: true });
  }
}

/** Copies a fixture and runs `standards init --skip-baseline` on it. */
export function initProject(fixture: string): Project {
  const project = new Project(fixture);
  const result = project.run("init", "--skip-baseline");
  if (result.status !== 0) {
    throw new Error(`init failed (${result.status}):\n${result.output}`);
  }
  return project;
}

/** An initialised dirty fixture with a fresh baseline. */
export function baselinedDirtyProject(): Project {
  const project = initProject("dirty");
  const result = project.run("baseline");
  if (result.status !== 0) {
    throw new Error(`baseline failed (${result.status}):\n${result.output}`);
  }
  return project;
}

export function sumCounts(map: Record<string, number>): number {
  return Object.values(map).reduce((sum, count) => sum + count, 0);
}
