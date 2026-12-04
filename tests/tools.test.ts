import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { initProject, type Project } from "./helpers/project.ts";

const projects: Project[] = [];
after(() => projects.forEach((project) => project.dispose()));

function clean(): Project {
  const project = initProject("clean");
  projects.push(project);
  return project;
}

const FEATURE_INTERNAL = "export const internalValue = 1;\n";
const FEATURE_ENTRY =
  'import { internalValue } from "./internal";\n\nexport const entryValue = internalValue + 1;\n';

describe("tool runners: edge cases", () => {
  it("ignores knip's CODEOWNERS owners field", () => {
    const project = clean();
    project.write(".github/CODEOWNERS", "* @example/team\n");
    project.write("src/orphan.ts", "export const orphan = 1;\n");
    const result = project.run("baseline");
    assert.equal(result.status, 0, result.output);
    const keys = Object.keys(project.baseline().knip);
    assert.ok(keys.length > 0, "the orphan file is still reported");
    assert.ok(
      keys.every((key) => !key.startsWith("owners")),
      `no owners entries: ${keys.join(", ")}`,
    );
  });

  it("does not treat Prettier config warnings as drift", () => {
    const project = clean();
    project.write(
      ".prettierrc.mjs",
      'import preset from "@paul/code-standards/prettier";\n\nexport default { ...preset, jsxBracketSameLine: false };\n',
    );
    const passing = project.run("check");
    assert.equal(passing.status, 0, passing.output);

    project.write("src/domain/drift.ts", "export const drift={a:1}\n");
    const failing = project.run("check");
    assert.equal(failing.status, 1, failing.output);
    assert.match(
      failing.stdout,
      /prettier {2}src\/domain\/drift\.ts {2}formatting drift/,
    );
    assert.doesNotMatch(failing.stdout, /prettier {2}.*deprecated/);
  });

  it("handles a dependency-cruiser config with outputType and a custom tsConfig", () => {
    const project = clean();
    project.write("tsconfig.app.json", project.read("tsconfig.json"));
    project.write(
      ".dependency-cruiser.cjs",
      'const { createDepcruiseConfig } = require("@paul/code-standards/depcruise");\n\nmodule.exports = createDepcruiseConfig({\n  options: { outputType: "err", tsConfig: { fileName: "tsconfig.app.json" } },\n});\n',
    );
    const result = project.run("check");
    assert.equal(result.status, 0, result.output);
  });

  it("enforces feature isolation (entry and same-feature imports are allowed)", () => {
    const project = clean();
    project.write("src/features/b/internal.ts", FEATURE_INTERNAL);
    project.write("src/features/b/index.ts", FEATURE_ENTRY);
    project.write(
      "src/features/a/uses-entry.ts",
      'import { entryValue } from "../b";\n\nexport const viaEntry = entryValue;\n',
    );
    project.write(
      "src/features/a/uses-internal.ts",
      'import { internalValue } from "../b/internal";\n\nexport const viaInternal = internalValue;\n',
    );
    const result = project.run("check");
    assert.equal(result.status, 1, result.output);
    const violations = result.stdout
      .split("\n")
      .filter((line) => line.includes("no-cross-feature-internals"));
    assert.deepEqual(violations, [
      "✖ depcruise  src/features/a/uses-internal.ts  no-cross-feature-internals → src/features/b/internal.ts  (current 1 vs baseline 0)",
    ]);
  });

  it("runs the Next.js ESLint preset", () => {
    const project = clean();
    project.write(
      "eslint.config.mjs",
      'import { createConfig } from "@paul/code-standards/eslint";\n\nexport default createConfig({ react: true, next: true });\n',
    );
    project.write(
      "src/components/Analytics.tsx",
      'export function Analytics() {\n  return <script src="https://example.com/a.js" />;\n}\n',
    );
    const result = project.run("check");
    assert.equal(result.status, 1, result.output);
    assert.match(
      result.stdout,
      /eslint {2}src\/components\/Analytics\.tsx {2}@next\/next\/no-sync-scripts/,
    );
  });

  it("flags project-defined restrictedLiterals", () => {
    const project = clean();
    project.write(
      "eslint.config.mjs",
      'import { createConfig } from "@paul/code-standards/eslint";\n\nexport default createConfig({\n  react: true,\n  restrictedLiterals: [{ pattern: "^acct_[0-9]+$", message: "Hard-coded account id." }],\n});\n',
    );
    project.write(
      "src/domain/account.ts",
      'export const account = "acct_42";\nexport const label = "account";\n',
    );
    const result = project.run("check");
    assert.equal(result.status, 1, result.output);
    assert.match(
      result.stdout,
      /eslint {2}src\/domain\/account\.ts {2}no-restricted-syntax {2}\(current 1 vs baseline 0\)/,
    );
  });
});
