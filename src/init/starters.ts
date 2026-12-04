import { format } from "prettier";
import jscpdPreset from "../configs/jscpd/index.ts";
import knipPreset from "../configs/knip/index.ts";
import prettierPreset from "../configs/prettier/index.ts";
import { stableStringify } from "../core/json.ts";
import type { Stack } from "./detect.ts";

export const PACKAGE_NAME = "@paul/code-standards";

export const SCRIPTS: Record<string, string> = {
  lint: "eslint .",
  standards: "standards check",
  format: "prettier --write .",
};

function eslintConfig(stack: Stack): string {
  return [
    `import { createConfig } from "${PACKAGE_NAME}/eslint";`,
    "",
    "export default createConfig({",
    "  tsconfigRootDir: import.meta.dirname,",
    `  react: ${stack.react},`,
    `  next: ${stack.next},`,
    `  node: ${stack.node},`,
    "});",
    "",
  ].join("\n");
}

const DEPCRUISE_CONFIG = [
  `const { createDepcruiseConfig } = require("${PACKAGE_NAME}/depcruise");`,
  "",
  "module.exports = createDepcruiseConfig();",
  "",
].join("\n");

const PRETTIER_CONFIG = `export { default } from "${PACKAGE_NAME}/prettier";\n`;

function formatJson(value: unknown): Promise<string> {
  return format(stableStringify(value), { ...prettierPreset, parser: "json" });
}

/** Thin starter configs that extend (or, for JSON formats, mirror) the presets. */
export async function starterConfigs(
  stack: Stack,
): Promise<Record<string, string>> {
  return {
    "eslint.config.mjs": eslintConfig(stack),
    ".jscpd.json": await formatJson(jscpdPreset),
    ".dependency-cruiser.cjs": DEPCRUISE_CONFIG,
    "knip.json": await formatJson(knipPreset),
    ".prettierrc.mjs": PRETTIER_CONFIG,
  };
}

/** Other file names that already configure the same tool; if one exists, the starter is skipped. */
export const EQUIVALENT_CONFIGS: Record<string, string[]> = {
  "eslint.config.mjs": [
    "eslint.config.js",
    "eslint.config.cjs",
    "eslint.config.ts",
    "eslint.config.mts",
    "eslint.config.cts",
  ],
  ".dependency-cruiser.cjs": [
    ".dependency-cruiser.js",
    ".dependency-cruiser.mjs",
    ".dependency-cruiser.json",
  ],
  "knip.json": [
    ".knip.json",
    "knip.jsonc",
    ".knip.jsonc",
    "knip.ts",
    "knip.js",
    "knip.config.ts",
    "knip.config.js",
  ],
  ".prettierrc.mjs": [
    ".prettierrc",
    ".prettierrc.json",
    ".prettierrc.yaml",
    ".prettierrc.yml",
    ".prettierrc.json5",
    ".prettierrc.js",
    ".prettierrc.cjs",
    ".prettierrc.ts",
    ".prettierrc.toml",
    "prettier.config.js",
    "prettier.config.mjs",
    "prettier.config.cjs",
    "prettier.config.ts",
  ],
};
