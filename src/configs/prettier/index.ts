import type { Config } from "prettier";

/** Prettier's defaults, stated explicitly so they stay stable across Prettier upgrades. */
const prettierPreset: Config = {
  printWidth: 80,
  tabWidth: 2,
  semi: true,
  singleQuote: false,
  trailingComma: "all",
  bracketSpacing: true,
  arrowParens: "always",
  endOfLine: "lf",
};

export default prettierPreset;
