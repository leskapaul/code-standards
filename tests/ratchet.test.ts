import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { tableModule } from "./helpers/generate.ts";
import {
  baselinedDirtyProject,
  type BaselineJson,
  type Project,
} from "./helpers/project.ts";

interface RatchetCase {
  name: string;
  fix: (project: Project) => void;
  reintroduce: (project: Project) => void;
  tightened: (before: BaselineJson, after: BaselineJson) => void;
}

const cases: RatchetCase[] = [
  {
    name: "fixing an ESLint error",
    fix: (p) => p.replace("src/any.ts", "input: any", "input: unknown"),
    reintroduce: (p) => p.replace("src/any.ts", "input: unknown", "input: any"),
    tightened: (_before, after) =>
      assert.equal(after.eslint["src/any.ts"], undefined),
  },
  {
    name: "shrinking an oversized file",
    fix: (p) => p.write("src/big-table.ts", tableModule("bigTable", 2040)),
    reintroduce: (p) =>
      p.write("src/big-table.ts", tableModule("bigTable", 2041)),
    tightened: (_before, after) =>
      assert.deepEqual(after.oversizedFiles, { "src/big-table.ts": 2040 }),
  },
  {
    name: "removing a clone",
    fix: (p) =>
      p.write(
        "src/dup-b.ts",
        'export { sumScores as sumRatings } from "./dup-a";\n',
      ),
    reintroduce: (p) =>
      p.write(
        "src/dup-b.ts",
        p.read("src/dup-a.ts").replace("sumScores", "sumRatings"),
      ),
    tightened: (before, after) => {
      assert.deepEqual(after.jscpd.clones, {});
      assert.ok(after.jscpd.maxPercentage < before.jscpd.maxPercentage);
    },
  },
  {
    name: "fixing a dependency-cruiser violation",
    fix: (p) =>
      p.write(
        "src/domain/order.ts",
        "export function placeOrder(id: string, save: (id: string) => string): string {\n  return save(id);\n}\n",
      ),
    reintroduce: (p) =>
      p.write(
        "src/domain/order.ts",
        'import { saveRecord } from "../infrastructure/db";\n\nexport function placeOrder(id: string): string {\n  return saveRecord(id);\n}\n',
      ),
    tightened: (_before, after) =>
      assert.ok(
        !Object.keys(after.depcruise).some((key) =>
          key.startsWith("domain-not-to-infrastructure-or-app"),
        ),
      ),
  },
  {
    name: "removing an unused export",
    fix: (p) =>
      p.write(
        "src/utils.ts",
        "export function usedHelper(name: string): string {\n  return name.trim();\n}\n",
      ),
    reintroduce: (p) =>
      p.append(
        "src/utils.ts",
        "\nexport function unusedHelper(name: string): string {\n  return name.toUpperCase();\n}\n",
      ),
    tightened: (_before, after) => assert.deepEqual(after.knip, {}),
  },
];

describe("ratchet tightening (standards check --update)", () => {
  const projects: Project[] = [];
  after(() => projects.forEach((project) => project.dispose()));

  for (const testCase of cases) {
    it(`${testCase.name} tightens the baseline; re-introducing it fails`, () => {
      const project = baselinedDirtyProject();
      projects.push(project);
      const before = project.baseline();
      testCase.fix(project);

      const update = project.run("check", "--update");
      assert.equal(update.status, 0, update.output);
      assert.match(update.stdout, /Tightened \.standards\/baseline\.json/);
      const tightened = project.baseline();
      assert.notDeepEqual(tightened, before);
      testCase.tightened(before, tightened);

      testCase.reintroduce(project);
      const recheck = project.run("check");
      assert.equal(recheck.status, 1, recheck.output);
    });
  }

  it("does not touch the baseline when --update meets a regression", () => {
    const project = baselinedDirtyProject();
    projects.push(project);
    const before = project.baselineText();
    project.replace("src/any.ts", "input: any", "input: unknown"); // improvement
    project.replace(
      "src/utils.ts",
      "usedHelper(name: string)",
      "usedHelper(name: any)",
    ); // regression
    const result = project.run("check", "--update");
    assert.equal(result.status, 1, result.output);
    assert.match(result.stdout, /was NOT updated/);
    assert.equal(project.baselineText(), before);
  });

  it("leaves the baseline alone when nothing improved", () => {
    const project = baselinedDirtyProject();
    projects.push(project);
    const before = project.baselineText();
    const result = project.run("check", "--update");
    assert.equal(result.status, 0, result.output);
    assert.doesNotMatch(result.stdout, /Tightened/);
    assert.equal(project.baselineText(), before);
  });
});
