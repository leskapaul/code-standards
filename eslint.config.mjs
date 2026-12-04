import { createConfig } from "@paul/code-standards/eslint";

export default createConfig({
  tsconfigRootDir: import.meta.dirname,
  node: true,
  ignores: ["tests/fixtures/", "tests/.work/", "orchestrator/", ".npm-cache/"],
});
