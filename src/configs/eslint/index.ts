import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import type { ESLint, Linter } from "eslint";
// eslint-disable-next-line sonarjs/deprecation -- reuse core max-lines so warning and error counts agree
import { builtinRules } from "eslint/use-at-your-own-risk";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import sonarjs from "eslint-plugin-sonarjs";
import globals from "globals";
import tseslint from "typescript-eslint";
import {
  COGNITIVE_COMPLEXITY_MAX,
  FILE_SIZE,
  ID_EXEMPT_FILES,
  IGNORED_DIRS,
  SIZE_EXEMPT_FILES,
} from "../shared.ts";
import { restrictedLiteralSelectors, type RestrictedLiteral } from "./uuid.ts";

export type { RestrictedLiteral } from "./uuid.ts";
export { UUID_PATTERN } from "./uuid.ts";

export const JS_TS_FILES = ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"];
export const TS_FILES = ["**/*.{ts,tsx,mts,cts}"];
export const DEFAULT_IGNORES = IGNORED_DIRS.map((dir) => `**/${dir}/`);

/** Rule id of the file-size warning (the error is core `max-lines`). */
export const FILE_SIZE_WARN_RULE = "code-standards/max-lines-warn";

// eslint-disable-next-line sonarjs/deprecation -- see import above
const maxLinesRule = builtinRules.get("max-lines");
if (!maxLinesRule) {
  throw new Error("ESLint core rule max-lines is unavailable");
}

const localPlugin: ESLint.Plugin = {
  meta: { name: "code-standards" },
  rules: { "max-lines-warn": maxLinesRule },
};

/** node:test's describe/it return promises the runner awaits itself. */
const NODE_TEST_CALLS = [
  {
    from: "package" as const,
    package: "node:test",
    name: ["describe", "it", "test", "suite", "before", "after"],
  },
];

export interface BaseTsOptions {
  /** Directory containing tsconfig.json (pass `import.meta.dirname`). Defaults to process.cwd(). */
  tsconfigRootDir?: string;
  /** Extra ignore globs (flat-config syntax). */
  ignores?: string[];
  /** Extra hard-coded literal patterns, reported like UUIDs. */
  restrictedLiterals?: RestrictedLiteral[];
}

function withFiles(
  configs: readonly Linter.Config[],
  files: string[],
): Linter.Config[] {
  return configs.map((config) => ({ ...config, files }));
}

function sizeAndComplexity(
  restrictedLiterals: RestrictedLiteral[] = [],
): Linter.Config[] {
  const lineOptions = { skipBlankLines: true, skipComments: true };
  return [
    { ...sonarjs.configs.recommended, files: JS_TS_FILES },
    {
      name: "code-standards/size-and-complexity",
      files: JS_TS_FILES,
      plugins: { "code-standards": localPlugin },
      rules: {
        "sonarjs/cognitive-complexity": ["error", COGNITIVE_COMPLEXITY_MAX],
        "max-lines": ["error", { max: FILE_SIZE.error, ...lineOptions }],
        [FILE_SIZE_WARN_RULE]: [
          "warn",
          { max: FILE_SIZE.warn, ...lineOptions },
        ],
        "max-lines-per-function": ["warn", { max: 150, ...lineOptions }],
        "no-restricted-syntax": [
          "error",
          ...restrictedLiteralSelectors(restrictedLiterals),
        ],
      },
    },
    {
      name: "code-standards/size-exemptions",
      files: SIZE_EXEMPT_FILES,
      rules: { "max-lines": "off", [FILE_SIZE_WARN_RULE]: "off" },
    },
    {
      name: "code-standards/id-exemptions",
      files: ID_EXEMPT_FILES,
      rules: { "no-restricted-syntax": "off" },
    },
  ];
}

/** ESLint recommended + typescript-eslint recommended-type-checked + Sonar + size/ID rules. */
export function baseTs(options: BaseTsOptions = {}): Linter.Config[] {
  return [
    {
      name: "code-standards/ignores",
      ignores: [...DEFAULT_IGNORES, ...(options.ignores ?? [])],
    },
    {
      ...js.configs.recommended,
      name: "code-standards/js-recommended",
      files: JS_TS_FILES,
    },
    ...withFiles(tseslint.configs.recommendedTypeChecked, TS_FILES),
    {
      name: "code-standards/typescript",
      files: TS_FILES,
      languageOptions: {
        parserOptions: {
          projectService: true,
          tsconfigRootDir: options.tsconfigRootDir ?? process.cwd(),
        },
      },
      rules: {
        "@typescript-eslint/no-explicit-any": "error",
        "@typescript-eslint/no-floating-promises": [
          "error",
          { allowForKnownSafeCalls: NODE_TEST_CALLS },
        ],
        "@typescript-eslint/consistent-type-imports": "error",
      },
    },
    {
      name: "code-standards/commonjs",
      files: ["**/*.cjs"],
      languageOptions: { sourceType: "commonjs", globals: globals.node },
    },
    ...sizeAndComplexity(options.restrictedLiterals),
  ];
}

/** React hooks (errors) + jsx-a11y recommended. */
export function react(): Linter.Config[] {
  return [
    { ...reactHooks.configs.flat.recommended, files: JS_TS_FILES },
    {
      ...jsxA11y.flatConfigs.recommended,
      files: JS_TS_FILES,
    },
    {
      name: "code-standards/react",
      files: JS_TS_FILES,
      languageOptions: {
        globals: globals.browser,
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
      rules: {
        "react-hooks/rules-of-hooks": "error",
        "react-hooks/exhaustive-deps": "error",
      },
    },
  ];
}

/** Next.js recommended + core-web-vitals. */
export function next(): Linter.Config[] {
  return withFiles(
    [
      nextPlugin.configs.recommended,
      nextPlugin.configs["core-web-vitals"],
    ] as Linter.Config[],
    JS_TS_FILES,
  );
}

/** Node.js globals for scripts and servers. */
export function node(): Linter.Config[] {
  return [
    {
      name: "code-standards/node",
      files: JS_TS_FILES,
      languageOptions: { globals: globals.node },
    },
  ];
}

export interface CreateConfigOptions extends BaseTsOptions {
  react?: boolean;
  next?: boolean;
  node?: boolean;
  /** Project-specific configs appended last (they win). */
  overrides?: Linter.Config[];
}

/** Composes the presets for a project. */
export function createConfig(
  options: CreateConfigOptions = {},
): Linter.Config[] {
  return [
    ...baseTs(options),
    ...(options.react || options.next ? react() : []),
    ...(options.next ? next() : []),
    ...(options.node ? node() : []),
    ...(options.overrides ?? []),
  ];
}
