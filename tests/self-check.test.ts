import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { REPO_ROOT, runCli } from "./helpers/project.ts";

function runBin(
  bin: string,
  args: string[],
): { status: number | null; output: string } {
  const result = spawnSync(
    path.join(REPO_ROOT, "node_modules", ".bin", bin),
    args,
    {
      cwd: REPO_ROOT,
      encoding: "utf8",
    },
  );
  return {
    status: result.status,
    output: `${result.stdout}\n${result.stderr}`,
  };
}

describe("self-check: code-standards dogfoods its own standards", () => {
  it("has zero baseline debt (no .standards/baseline.json)", () => {
    assert.equal(
      existsSync(path.join(REPO_ROOT, ".standards", "baseline.json")),
      false,
    );
  });

  it("passes its own ESLint config with zero errors and warnings", () => {
    const result = runBin("eslint", [".", "--max-warnings", "0"]);
    assert.equal(result.status, 0, result.output);
  });

  it("passes prettier --check", () => {
    const result = runBin("prettier", ["--check", "."]);
    assert.equal(result.status, 0, result.output);
  });

  it("passes standards check", () => {
    const result = runCli(REPO_ROOT, ["check"]);
    assert.equal(result.status, 0, result.output);
    assert.match(result.stdout, /standards check: OK/);
  });
});
