import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import {
  baselinedDirtyProject,
  sumCounts,
  type Project,
} from "./helpers/project.ts";

function isSorted(keys: string[]): boolean {
  return keys.every((key, i) => i === 0 || (keys[i - 1] as string) < key);
}

describe("dirty fixture: initial baseline", () => {
  let project: Project;
  before(() => {
    project = baselinedDirtyProject();
  });
  after(() => project.dispose());

  it("records every kind of debt in .standards/baseline.json", () => {
    const baseline = project.baseline();
    assert.equal(baseline.schemaVersion, 1);
    assert.deepEqual(baseline.eslint["src/complex.ts"], {
      "sonarjs/cognitive-complexity": 1,
    });
    assert.equal(
      baseline.eslint["src/any.ts"]?.["@typescript-eslint/no-explicit-any"],
      1,
    );
    assert.equal(
      baseline.eslint["src/async.ts"]?.[
        "@typescript-eslint/no-floating-promises"
      ],
      1,
    );
    assert.equal(baseline.eslint["src/tenant.ts"]?.["no-restricted-syntax"], 1);
    assert.equal(
      baseline.eslint["src/components/BadHooks.tsx"]?.[
        "react-hooks/rules-of-hooks"
      ],
      1,
    );
    assert.deepEqual(baseline.oversizedFiles, { "src/big-table.ts": 2050 });
    assert.equal(sumCounts(baseline.jscpd.clones), 1);
    assert.ok(baseline.jscpd.maxPercentage > 0);
    const depcruise = Object.keys(baseline.depcruise);
    assert.ok(
      depcruise.some((key) => key.startsWith("no-circular|src/cycle-")),
    );
    assert.ok(
      depcruise.includes(
        "domain-not-to-infrastructure-or-app|src/domain/order.ts|src/infrastructure/db.ts",
      ),
    );
    assert.deepEqual(baseline.knip, { "exports|src/utils.ts|unusedHelper": 1 });
    // max-lines lives under oversizedFiles, never under eslint.
    for (const rules of Object.values(baseline.eslint)) {
      assert.equal(rules["max-lines"], undefined);
    }
  });

  it("is deterministically sorted and stable across runs", () => {
    const first = project.baselineText();
    const baseline = project.baseline();
    assert.ok(isSorted(Object.keys(baseline)));
    assert.ok(isSorted(Object.keys(baseline.eslint)));
    for (const rules of Object.values(baseline.eslint)) {
      assert.ok(isSorted(Object.keys(rules)));
    }
    assert.ok(isSorted(Object.keys(baseline.depcruise)));
    const rerun = project.run("baseline");
    assert.equal(rerun.status, 0, rerun.output);
    assert.equal(project.baselineText(), first);
  });

  it("then passes standards check with exit 0", () => {
    const result = project.run("check");
    assert.equal(result.status, 0, result.output);
    assert.match(result.stdout, /standards check: OK/);
  });

  it("standards report prints the debt summary and hotspots", () => {
    const result = project.run("report");
    assert.equal(result.status, 0, result.output);
    assert.match(result.stdout, /Debt summary/);
    assert.match(result.stdout, /eslint\s+\d+ error\(s\)/);
    assert.match(result.stdout, /jscpd\s+1 clone\(s\)/);
    assert.match(result.stdout, /Top hotspots by ESLint errors:/);
    assert.match(result.stdout, /src\/components\/BadHooks\.tsx/);
    assert.match(
      result.stdout,
      /Oversized files[^\n]*\n\s+2050\s+src\/big-table\.ts/,
    );
  });
});
