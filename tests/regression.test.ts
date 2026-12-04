import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { tableModule } from "./helpers/generate.ts";
import { baselinedDirtyProject, type Project } from "./helpers/project.ts";

const DUP_A_TOP = "export function sumScores(";

const projects: Project[] = [];
after(() => projects.forEach((project) => project.dispose()));

function scenario(
  mutate: (project: Project) => void,
): ReturnType<Project["run"]> {
  const project = baselinedDirtyProject();
  projects.push(project);
  const baselineBefore = project.baselineText();
  mutate(project);
  const result = project.run("check");
  assert.equal(project.baselineText(), baselineBefore, "check never writes");
  return result;
}

describe("regression detection: ESLint and file size", () => {
  it("fails on a new ESLint error (new file/rule pair)", () => {
    const result = scenario((p) =>
      p.replace(
        "src/utils.ts",
        "usedHelper(name: string)",
        "usedHelper(name: any)",
      ),
    );
    assert.equal(result.status, 1, result.output);
    assert.match(
      result.stdout,
      /eslint {2}src\/utils\.ts {2}@typescript-eslint\/no-explicit-any {2}\(current 1 vs baseline 0\)/,
    );
    assert.match(result.stdout, /fix: Use a precise type/);
  });

  it("fails when an existing file/rule error count grows", () => {
    const result = scenario((p) =>
      p.replace(
        "src/any.ts",
        "): string {",
        "): string {\n  const extra: any = input;\n  void extra;",
      ),
    );
    assert.equal(result.status, 1, result.output);
    assert.match(
      result.stdout,
      /src\/any\.ts {2}@typescript-eslint\/no-explicit-any {2}\(current 2 vs baseline 1\)/,
    );
  });

  it("fails when a file newly exceeds 2,000 code lines", () => {
    const result = scenario((p) => {
      p.write("src/huge-table.ts", tableModule("hugeTable", 2001));
      p.append("src/index.ts", 'export { hugeTable } from "./huge-table";\n');
    });
    assert.equal(result.status, 1, result.output);
    assert.match(
      result.stdout,
      /file-size {2}src\/huge-table\.ts {2}max-lines {2}\(current 2001 vs baseline 0\)/,
    );
    assert.match(result.stdout, /Split the file/);
  });

  it("fails when a baselined oversized file grows by one code line", () => {
    const result = scenario((p) =>
      p.write("src/big-table.ts", tableModule("bigTable", 2051)),
    );
    assert.equal(result.status, 1, result.output);
    assert.match(
      result.stdout,
      /file-size {2}src\/big-table\.ts {2}max-lines {2}\(current 2051 vs baseline 2050\)/,
    );
  });
});

describe("regression detection: duplication, architecture, dead code, formatting", () => {
  it("fails on a new jscpd clone", () => {
    const result = scenario((p) => {
      p.write(
        "src/dup-c.ts",
        p.read("src/dup-a.ts").replace("sumScores", "sumGrades"),
      );
      p.append("src/index.ts", 'export { sumGrades } from "./dup-c";\n');
    });
    assert.equal(result.status, 1, result.output);
    assert.match(result.stdout, /jscpd {2}clone [0-9a-f]{12}/);
    assert.match(
      result.stdout,
      /src\/dup-[abc]\.ts:\d+-\d+ ≡ src\/dup-c\.ts:\d+-\d+/,
    );
    assert.match(result.stdout, /Extract the duplicated code/);
  });

  it("fails when duplication % rises without a new clone", () => {
    const result = scenario((p) => {
      // Removing non-duplicated code raises the duplicated share.
      p.remove("src/big-table.ts");
      p.replace(
        "src/index.ts",
        'export { bigTable } from "./big-table";\n',
        "",
      );
    });
    assert.equal(result.status, 1, result.output);
    assert.match(
      result.stdout,
      /jscpd {2}duplication [\d.]+% vs baseline [\d.]+%/,
    );
  });

  it("passes when an existing clone only shifts down by unrelated lines", () => {
    const result = scenario((p) => {
      p.replace(
        "src/dup-a.ts",
        DUP_A_TOP,
        "const SCALE = 100;\n\nexport function scale(value: number): number {\n  return value * SCALE;\n}\n\n" +
          DUP_A_TOP,
      );
      p.replace(
        "src/index.ts",
        "export { sumScores }",
        "export { scale, sumScores }",
      );
    });
    assert.equal(result.status, 0, result.output);
  });

  it("fails on a new dependency-cruiser violation", () => {
    const result = scenario((p) => {
      p.write(
        "src/domain/audit.ts",
        'import { saveRecord } from "../infrastructure/db";\n\nexport function audit(id: string): string {\n  return saveRecord(`audit:${id}`);\n}\n',
      );
      p.append("src/index.ts", 'export { audit } from "./domain/audit";\n');
    });
    assert.equal(result.status, 1, result.output);
    assert.match(
      result.stdout,
      /depcruise {2}src\/domain\/audit\.ts {2}domain-not-to-infrastructure-or-app → src\/infrastructure\/db\.ts/,
    );
  });

  it("fails on a new knip unused export", () => {
    const result = scenario((p) =>
      p.append(
        "src/utils.ts",
        "\nexport function alsoUnused(): number {\n  return 1;\n}\n",
      ),
    );
    assert.equal(result.status, 1, result.output);
    assert.match(result.stdout, /knip {2}src\/utils\.ts {2}exports alsoUnused/);
  });

  it("fails on a new knip unused file", () => {
    const result = scenario((p) =>
      p.write("src/orphan.ts", "export const orphan = 1;\n"),
    );
    assert.equal(result.status, 1, result.output);
    assert.match(result.stdout, /knip {2}src\/orphan\.ts {2}files/);
  });

  it("fails on Prettier formatting drift", () => {
    const result = scenario((p) =>
      p.write(
        "src/infrastructure/db.ts",
        "export function saveRecord(id:string):string{return `saved:${id}`}\n",
      ),
    );
    assert.equal(result.status, 1, result.output);
    assert.match(
      result.stdout,
      /prettier {2}src\/infrastructure\/db\.ts {2}formatting drift/,
    );
    assert.match(result.stdout, /npm run format/);
  });
});
