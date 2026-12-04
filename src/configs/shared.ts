/** Directories every tool skips. Paths are relative to the project root. */
export const IGNORED_DIRS = [
  "node_modules",
  "dist",
  ".next",
  "build",
  "coverage",
  ".standards",
] as const;

/** Files exempt from the file-size limit (tests, migrations, seeds, generated code). */
export const SIZE_EXEMPT_FILES = [
  "**/*.test.*",
  "**/*.spec.*",
  "**/__tests__/**",
  "**/migrations/**",
  "**/seeds/**",
  "**/seed.*",
  "**/generated/**",
  "**/*.generated.*",
  "**/*.d.ts",
];

/** Files where hard-coded IDs are allowed: constants modules and tests. */
export const ID_EXEMPT_FILES = [
  "**/constants.ts",
  "**/*.constants.ts",
  "**/*.test.*",
  "**/*.spec.*",
  "**/__tests__/**",
];

/** File-size thresholds in non-blank, non-comment lines. */
export const FILE_SIZE = { warn: 1500, error: 2000 } as const;

export const COGNITIVE_COMPLEXITY_MAX = 17;
