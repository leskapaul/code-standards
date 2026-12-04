import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { baselinedDirtyProject, type Project } from "./helpers/project.ts";

describe("rule-upgrade merge (standards baseline --merge)", () => {
  let project: Project | undefined;
  after(() => project?.dispose());

  it("absorbs violations of a stricter rule and prunes resolved entries", () => {
    project = baselinedDirtyProject();
    // Simulate upgrading to a stricter preset: a new error-level rule.
    project.replace(
      "eslint.config.mjs",
      "  node: false,\n",
      '  node: false,\n  overrides: [{ rules: { "no-console": "error" } }],\n',
    );
    project.replace(
      "src/infrastructure/db.ts",
      "  return",
      "  console.log(id);\n  return",
    );
    // Meanwhile one old violation has been fixed.
    project.replace("src/any.ts", "input: any", "input: unknown");

    const failing = project.run("check");
    assert.equal(failing.status, 1, failing.output);
    assert.match(failing.stdout, /no-console/);

    const merge = project.run("baseline", "--merge");
    assert.equal(merge.status, 0, merge.output);
    assert.match(merge.stdout, /Merged: 1 added\/raised, 1 pruned\/lowered/);
    assert.match(
      merge.stdout,
      /\+ eslint {2}src\/infrastructure\/db\.ts {2}no-console/,
    );
    assert.match(
      merge.stdout,
      /- eslint {2}src\/any\.ts {2}@typescript-eslint\/no-explicit-any/,
    );

    const baseline = project.baseline();
    assert.equal(
      baseline.eslint["src/infrastructure/db.ts"]?.["no-console"],
      1,
    );
    assert.equal(baseline.eslint["src/any.ts"], undefined);
    // Pre-existing debt is kept.
    assert.equal(
      baseline.eslint["src/complex.ts"]?.["sonarjs/cognitive-complexity"],
      1,
    );

    const check = project.run("check");
    assert.equal(check.status, 0, check.output);
  });
});
