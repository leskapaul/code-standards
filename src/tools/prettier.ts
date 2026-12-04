import { StandardsError } from "../core/errors.ts";
import { runNodeBin } from "./bin.ts";

/**
 * Read-only Prettier check (honours .gitignore and .prettierignore). Returns drifted files.
 * `--list-different` is the same check as `--check`, but prints only drifted paths on stdout,
 * so config warnings on stderr can never be mistaken for files.
 */
export function runPrettierCheck(root: string): string[] {
  const result = runNodeBin(
    "prettier",
    "prettier",
    ["--list-different", ".", "--no-error-on-unmatched-pattern"],
    root,
  );
  if (result.error || (result.status !== 0 && result.status !== 1)) {
    const reason = result.error?.message ?? (result.stderr || result.stdout);
    throw new StandardsError(`prettier failed: ${reason.trim()}`);
  }
  if (result.status === 0) return [];
  const files = result.stdout
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  if (files.length === 0) {
    const reason = (result.stderr || result.stdout).trim();
    throw new StandardsError(
      `prettier reported drift but listed no files: ${reason}`,
    );
  }
  return files;
}
