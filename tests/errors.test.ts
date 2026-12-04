import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { initProject, type Project } from "./helpers/project.ts";

describe("error handling (exit code 2)", () => {
  let project: Project;
  before(() => {
    project = initProject("clean");
  });
  after(() => project.dispose());

  it("rejects an invalid command or option", () => {
    const command = project.run("deploy");
    assert.equal(command.status, 2);
    assert.match(command.stderr, /Unknown command "deploy"/);
    const option = project.run("check", "--force");
    assert.equal(option.status, 2);
    assert.match(option.stderr, /Unknown or incomplete option "--force"/);
  });

  it("rejects a baseline that is not JSON", () => {
    project.write(".standards/baseline.json", "{ not json");
    const result = project.run("check");
    assert.equal(result.status, 2, result.output);
    assert.match(result.stderr, /not valid JSON/);
    assert.equal(project.run("report").status, 2);
    project.remove(".standards/baseline.json");
  });

  it("rejects a baseline with the wrong shape", () => {
    project.write(
      ".standards/baseline.json",
      JSON.stringify({ schemaVersion: 1, eslint: [], oversizedFiles: {} }),
    );
    const result = project.run("check");
    assert.equal(result.status, 2, result.output);
    assert.match(result.stderr, /"eslint" must be an object/);
    assert.equal(project.run("baseline", "--merge").status, 2);
    project.remove(".standards/baseline.json");
  });

  it("fails on a broken ESLint config", () => {
    const original = project.read("eslint.config.mjs");
    project.write("eslint.config.mjs", 'throw new Error("broken config");\n');
    const result = project.run("check");
    assert.equal(result.status, 2, result.output);
    assert.match(result.stderr, /ESLint failed to run.*broken config/s);
    project.write("eslint.config.mjs", original);
  });

  it("fails on a missing ESLint config", () => {
    const original = project.read("eslint.config.mjs");
    project.remove("eslint.config.mjs");
    const result = project.run("check");
    assert.equal(result.status, 2, result.output);
    assert.match(result.stderr, /No eslint\.config\.\* in the project root/);
    project.write("eslint.config.mjs", original);
  });

  it("fails on a broken knip or jscpd config", () => {
    const knip = project.read("knip.json");
    project.write("knip.json", "{ broken");
    assert.equal(project.run("check").status, 2);
    project.write("knip.json", knip);

    const jscpd = project.read(".jscpd.json");
    project.write(".jscpd.json", "[1, 2]");
    const result = project.run("check");
    assert.equal(result.status, 2, result.output);
    assert.match(result.stderr, /Invalid config \.jscpd\.json/);
    for (const [field, value, expected] of [
      ["minTokens", "fifty", /"minTokens" must be a positive integer/],
      ["minLines", 0, /"minLines" must be a positive integer/],
      ["ignore", "dist", /"ignore" must be an array of strings/],
      ["format", ["typescript", 1], /"format" must be an array of strings/],
    ] as const) {
      project.write(".jscpd.json", JSON.stringify({ [field]: value }));
      const invalid = project.run("check");
      assert.equal(invalid.status, 2, invalid.output);
      assert.match(invalid.stderr, expected);
    }
    project.write(".jscpd.json", jscpd);

    assert.equal(project.run("check").status, 0);
  });
});
