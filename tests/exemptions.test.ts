import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { tableModule } from "./helpers/generate.ts";
import { initProject, type Project } from "./helpers/project.ts";

const UUID = "123e4567-e89b-12d3-a456-426614174000";
const UUID_UPPER = "3F2504E0-4F89-11D3-9A0C-0305E82C3301";

const SIZE_EXEMPT = [
  "src/__tests__/big.ts",
  "src/big.test.ts",
  "src/big.spec.ts",
  "src/migrations/001-init.ts",
  "src/seeds/users.ts",
  "src/seed.ts",
  "src/generated/client.ts",
  "src/schema.generated.ts",
];

const ID_EXEMPT = [
  "src/constants.ts",
  "src/billing.constants.ts",
  "src/ids.test.ts",
  "src/__tests__/ids.ts",
];

describe("exemptions", () => {
  let project: Project;
  before(() => {
    project = initProject("clean");
    SIZE_EXEMPT.forEach((file, i) =>
      project.write(file, tableModule(`table${i}`, 2100)),
    );
    project.write("src/oversized.ts", tableModule("oversized", 2100));
    ID_EXEMPT.forEach((file, i) =>
      project.write(file, `export const ID_${i} = "${UUID}";\n`),
    );
    project.write("src/hardcoded.ts", `export const TENANT = "${UUID}";\n`);
    project.write(
      "src/hardcoded-upper.ts",
      `export const TENANT = \`${UUID_UPPER}\`;\n`,
    );
    const result = project.run("baseline");
    assert.equal(result.status, 0, result.output);
  });
  after(() => project.dispose());

  it("exempts tests, migrations, seeds and generated files from max-lines", () => {
    assert.deepEqual(project.baseline().oversizedFiles, {
      "src/oversized.ts": 2100,
    });
  });

  it("exempts constants modules and tests from the UUID literal rule", () => {
    const flagged = Object.entries(project.baseline().eslint)
      .filter(([, rules]) => rules["no-restricted-syntax"])
      .map(([file]) => file)
      .sort((a, b) => a.localeCompare(b));
    assert.deepEqual(flagged, ["src/hardcoded-upper.ts", "src/hardcoded.ts"]);
  });
});
