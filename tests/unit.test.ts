import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseArgs } from "../src/cli/args.ts";
import {
  emptyBaseline,
  parseBaseline,
  serializeBaseline,
  type Baseline,
} from "../src/core/baseline.ts";
import {
  compareBaselines,
  duplicationImproved,
  duplicationRegressed,
} from "../src/core/compare.ts";
import { StandardsError } from "../src/core/errors.ts";
import { lineDiff } from "../src/init/diff.ts";
import { detectStack } from "../src/init/detect.ts";
import { cloneFingerprint } from "../src/tools/jscpd.ts";

function baselineWith(partial: Partial<Baseline>): Baseline {
  return { ...emptyBaseline(), ...partial };
}

describe("baseline serialisation", () => {
  it("sorts keys at every level and drops zero counts", () => {
    const text = serializeBaseline(
      baselineWith({
        eslint: { "src/z.ts": { b: 1, a: 2 }, "src/a.ts": { x: 0 } },
        knip: { "z|f|s": 1, "a|f|s": 1 },
      }),
    );
    const parsed = JSON.parse(text) as Baseline;
    assert.deepEqual(Object.keys(parsed), [
      "depcruise",
      "eslint",
      "jscpd",
      "knip",
      "oversizedFiles",
      "schemaVersion",
    ]);
    assert.deepEqual(Object.keys(parsed.eslint), ["src/z.ts"]);
    assert.deepEqual(Object.keys(parsed.eslint["src/z.ts"] ?? {}), ["a", "b"]);
    assert.deepEqual(Object.keys(parsed.knip), ["a|f|s", "z|f|s"]);
    assert.ok(text.endsWith("}\n"));
  });

  it("is byte-identical regardless of insertion order", () => {
    const a = baselineWith({ depcruise: { b: 1, a: 1 } });
    const b = baselineWith({ depcruise: { a: 1, b: 1 } });
    assert.equal(serializeBaseline(a), serializeBaseline(b));
  });

  it("rejects malformed baselines", () => {
    assert.throws(() => parseBaseline([]), StandardsError);
    assert.throws(() => parseBaseline({ schemaVersion: 99 }), /schemaVersion/);
    assert.throws(
      () =>
        parseBaseline({ ...emptyBaseline(), eslint: { "a.ts": { r: -1 } } }),
      /non-negative integer/,
    );
    assert.throws(
      () => parseBaseline({ ...emptyBaseline(), jscpd: { clones: {} } }),
      /jscpd/,
    );
    assert.deepEqual(parseBaseline(emptyBaseline()), emptyBaseline());
  });
});

describe("ratchet comparison", () => {
  const before = baselineWith({
    eslint: { "a.ts": { r1: 2 } },
    oversizedFiles: { "big.ts": 2100 },
    jscpd: { maxPercentage: 5, clones: { c1: 1 } },
  });

  it("flags new keys, grown counts and higher duplication as regressions", () => {
    const after = baselineWith({
      eslint: { "a.ts": { r1: 3 }, "b.ts": { r2: 1 } },
      oversizedFiles: { "big.ts": 2101 },
      jscpd: { maxPercentage: 5.01, clones: { c1: 1, c2: 1 } },
    });
    const result = compareBaselines(before, after);
    assert.deepEqual(
      result.regressions
        .map((change) => `${change.category}:${change.key}`)
        .sort((a, b) => a.localeCompare(b)),
      ["eslint:a.ts|r1", "eslint:b.ts|r2", "jscpd:c2", "oversizedFiles:big.ts"],
    );
    assert.ok(duplicationRegressed(result));
  });

  it("reports shrinking metrics as improvements only", () => {
    const after = baselineWith({
      eslint: { "a.ts": { r1: 1 } },
      jscpd: { maxPercentage: 4, clones: {} },
    });
    const result = compareBaselines(before, after);
    assert.equal(result.regressions.length, 0);
    assert.equal(result.improvements.length, 3);
    assert.ok(duplicationImproved(result));
  });
});

describe("clone fingerprints", () => {
  it("ignore whitespace and side/file order but not content or files", () => {
    const fp = cloneFingerprint(["a b", "a b"], ["x.ts", "y.ts"]);
    assert.match(fp, /^[0-9a-f]{64}$/);
    assert.equal(fp, cloneFingerprint(["a  b", "\ta\nb "], ["y.ts", "x.ts"]));
    assert.notEqual(fp, cloneFingerprint(["a c", "a c"], ["x.ts", "y.ts"]));
    assert.notEqual(fp, cloneFingerprint(["a b", "a b"], ["x.ts", "z.ts"]));
  });
});

describe("cli arguments", () => {
  it("parses commands and flags", () => {
    const parsed = parseArgs(["check", "--update"]);
    assert.equal(parsed.command, "check");
    assert.ok(parsed.flags.has("--update"));
    assert.equal(
      parseArgs(["init", "--package-spec", "file:../cs"]).values.get(
        "--package-spec",
      ),
      "file:../cs",
    );
  });

  it("rejects unknown commands and flags", () => {
    assert.throws(() => parseArgs(["deploy"]), StandardsError);
    assert.throws(() => parseArgs(["check", "--merge"]), StandardsError);
    assert.throws(() => parseArgs(["init", "--package-spec"]), StandardsError);
  });
});

describe("init helpers", () => {
  it("detects the stack from package.json", () => {
    const stack = detectStack("/nonexistent", {
      dependencies: { next: "16", react: "19" },
      devDependencies: { typescript: "5" },
    });
    assert.deepEqual(stack, {
      typescript: true,
      react: true,
      next: true,
      node: false,
    });
    assert.equal(detectStack("/nonexistent", {}).node, true);
  });

  it("renders a line diff of an existing file against the starter", () => {
    assert.deepEqual(lineDiff("a\nb\nc", "a\nx\nc"), ["- b", "+ x"]);
    assert.deepEqual(lineDiff("same", "same"), []);
  });
});
