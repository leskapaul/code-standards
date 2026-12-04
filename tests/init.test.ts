import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { Project } from "./helpers/project.ts";

const STARTERS = [
  "eslint.config.mjs",
  ".jscpd.json",
  ".dependency-cruiser.cjs",
  "knip.json",
  ".prettierrc.mjs",
];

interface Manifest {
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

describe("standards init", () => {
  const projects: Project[] = [];
  after(() => projects.forEach((project) => project.dispose()));

  function fresh(fixture: string): Project {
    const project = new Project(fixture);
    projects.push(project);
    return project;
  }

  it("sets up a TS/React project, generates a baseline and is idempotent", () => {
    const project = fresh("dirty");
    const first = project.run("init");
    assert.equal(first.status, 0, first.output);
    assert.match(first.stdout, /Detected stack: typescript, react/);
    for (const file of [
      ...STARTERS,
      "AGENTS.md",
      "CLAUDE.md",
      ".standards/baseline.json",
    ]) {
      assert.ok(project.exists(file), `${file} created`);
    }
    const eslintConfig = project.read("eslint.config.mjs");
    assert.match(eslintConfig, /from "@paul\/code-standards\/eslint"/);
    assert.match(eslintConfig, /react: true/);
    assert.match(eslintConfig, /next: false/);
    assert.match(
      project.read(".dependency-cruiser.cjs"),
      /@paul\/code-standards\/depcruise/,
    );
    assert.match(
      project.read(".prettierrc.mjs"),
      /@paul\/code-standards\/prettier/,
    );
    assert.equal(project.read("CLAUDE.md"), "Follow AGENTS.md.\n");
    assert.match(project.read("AGENTS.md"), /## Project-specific/);

    const manifest = JSON.parse(project.read("package.json")) as Manifest;
    assert.deepEqual(manifest.scripts, {
      lint: "eslint .",
      standards: "standards check",
      format: "prettier --write .",
    });
    assert.equal(manifest.devDependencies?.["@paul/code-standards"], "^0.1.0");
    assert.ok(Object.keys(project.baseline().eslint).length > 0);
    assert.match(first.stdout, /npm run format/);
    assert.match(first.stdout, /verify_cmd: npm run standards/);

    const snapshot = project.snapshot();
    const second = project.run("init");
    assert.equal(second.status, 0, second.output);
    assert.doesNotMatch(second.stdout, /created|updated/);
    assert.deepEqual(project.snapshot(), snapshot);

    const check = project.run("check");
    assert.equal(check.status, 0, check.output);
  });

  it("detects Next.js and keeps unrelated or customised scripts", () => {
    const project = fresh("clean");
    const manifest = JSON.parse(project.read("package.json")) as Manifest;
    manifest.dependencies = { ...manifest.dependencies, next: "^16.0.0" };
    manifest.scripts = { build: "next build", lint: "next lint" };
    project.write("package.json", `${JSON.stringify(manifest, null, 2)}\n`);

    const result = project.run("init", "--skip-baseline");
    assert.equal(result.status, 0, result.output);
    assert.match(result.stdout, /Detected stack: typescript, react, next/);
    assert.match(project.read("eslint.config.mjs"), /next: true/);
    assert.match(result.stdout, /kept existing script "lint": "next lint"/);
    const updated = JSON.parse(project.read("package.json")) as Manifest;
    assert.deepEqual(updated.scripts, {
      build: "next build",
      lint: "next lint",
      standards: "standards check",
      format: "prettier --write .",
    });
    assert.equal(project.exists(".standards/baseline.json"), false);
  });

  it("never overwrites customised configs or AGENTS.md and prints a diff", () => {
    const project = fresh("clean");
    const customEslint =
      'import { createConfig } from "@paul/code-standards/eslint";\n\nexport default createConfig({ react: true });\n';
    const customAgents = "# Our rules\n\n- Be kind.\n";
    project.write("eslint.config.mjs", customEslint);
    project.write("AGENTS.md", customAgents);
    project.write(".prettierrc", '{ "semi": false }\n');

    const result = project.run("init", "--skip-baseline");
    assert.equal(result.status, 0, result.output);
    assert.equal(project.read("eslint.config.mjs"), customEslint);
    assert.equal(project.read("AGENTS.md"), customAgents);
    assert.match(result.stdout, /kept existing eslint\.config\.mjs/);
    assert.match(result.stdout, /kept existing AGENTS\.md/);
    assert.match(
      result.stdout,
      /kept existing \.prettierrc \(not adding \.prettierrc\.mjs/,
    );
    assert.equal(project.exists(".prettierrc.mjs"), false);
    assert.match(result.stdout, /- - Be kind\./);
    assert.match(result.stdout, /\+ ## Project-specific/);
  });
});
