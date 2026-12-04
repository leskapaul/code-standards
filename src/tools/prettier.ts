import { StandardsError } from "../core/errors.ts";
import { runNodeBin } from "./bin.ts";

const DRIFT_LINE = /^\[warn\] (.+)$/;

/** `prettier --check .` (read-only; honours .gitignore and .prettierignore). Returns drifted files. */
export function runPrettierCheck(root: string): string[] {
  const result = runNodeBin(
    "prettier",
    "prettier",
    ["--check", ".", "--no-error-on-unmatched-pattern"],
    root,
  );
  if (result.error || (result.status !== 0 && result.status !== 1)) {
    const reason = result.error?.message ?? (result.stderr || result.stdout);
    throw new StandardsError(`prettier failed: ${reason.trim()}`);
  }
  const output = `${result.stdout}\n${result.stderr}`;
  return output
    .split("\n")
    .map((line) => DRIFT_LINE.exec(line.trim())?.[1])
    .filter(
      (file): file is string =>
        file !== undefined && !file.startsWith("Code style issues"),
    );
}
