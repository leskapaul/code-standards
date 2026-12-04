import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { tableModule } from "./helpers/generate.ts";
import { initProject, type Project } from "./helpers/project.ts";

describe("clean fixture", () => {
  const projects: Project[] = [];
  after(() => projects.forEach((project) => project.dispose()));

  it("passes standards check with exit 0 and no baseline", () => {
    const project = initProject("clean");
    projects.push(project);
    const result = project.run("check");
    assert.equal(result.status, 0, result.output);
    assert.match(result.stdout, /standards check: OK/);
    assert.equal(project.exists(".standards/baseline.json"), false);
  });

  it("warns (but passes) for a file between 1,501 and 2,000 code lines", () => {
    const project = initProject("clean");
    projects.push(project);
    project.write("src/mid-table.ts", tableModule("midTable", 1600));
    project.append("src/index.ts", 'export { midTable } from "./mid-table";\n');
    const result = project.run("check");
    assert.equal(result.status, 0, result.output);
    assert.match(result.stdout, /warning/);
    assert.match(
      result.stdout,
      /src\/mid-table\.ts:\d+ code-standards\/max-lines-warn: .*\(1600\)/,
    );
  });
});
