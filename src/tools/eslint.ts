import path from "node:path";
import { ESLint } from "eslint";
import { FILE_SIZE_WARN_RULE } from "../configs/eslint/index.ts";
import type { CountMap } from "../core/baseline.ts";
import { StandardsError, errorMessage } from "../core/errors.ts";
import { findConfig } from "./config-file.ts";
import { toPosix, type Details } from "./types.ts";

const ESLINT_CONFIGS = [
  "eslint.config.js",
  "eslint.config.mjs",
  "eslint.config.cjs",
  "eslint.config.ts",
  "eslint.config.mts",
  "eslint.config.cts",
] as const;

export interface EslintResult {
  errors: Record<string, CountMap>;
  oversizedFiles: CountMap;
  warnings: string[];
}

const FATAL_RULE = "fatal-parse-error";
const LINE_COUNT = /\((\d+)\)/;

function lineCount(message: string, file: string): number {
  const match = LINE_COUNT.exec(message);
  if (!match?.[1])
    throw new StandardsError(
      `Cannot read line count for ${file} from: ${message}`,
    );
  return Number(match[1]);
}

interface Accumulator extends EslintResult {
  details: Details;
}

function recordError(
  acc: Accumulator,
  file: string,
  message: ESLint.LintResult["messages"][number],
): void {
  const rule = message.ruleId ?? FATAL_RULE;
  if (rule === "max-lines") {
    acc.oversizedFiles[file] = lineCount(message.message, file);
    acc.details.add("oversizedFiles", file, message.message);
    return;
  }
  const rules = (acc.errors[file] ??= {});
  rules[rule] = (rules[rule] ?? 0) + 1;
  acc.details.add(
    "eslint",
    `${file}|${rule}`,
    `L${message.line}:${message.column} ${message.message}`,
  );
}

function collectWarnings(
  acc: Accumulator,
  file: string,
  result: ESLint.LintResult,
): void {
  for (const message of result.messages) {
    if (message.severity !== 1) continue;
    if (
      message.ruleId === FILE_SIZE_WARN_RULE &&
      acc.oversizedFiles[file] !== undefined
    )
      continue;
    const rule = message.ruleId ?? "eslint";
    acc.warnings.push(`${file}:${message.line} ${rule}: ${message.message}`);
  }
}

/** Lints the project with its own eslint.config.*; errors are counted, warnings reported. */
export async function runEslint(
  root: string,
  details: Details,
): Promise<EslintResult> {
  const configFile = findConfig(root, ESLINT_CONFIGS);
  if (!configFile) {
    throw new StandardsError(
      "No eslint.config.* in the project root. Run `standards init` to create one.",
    );
  }
  let results: ESLint.LintResult[];
  try {
    const eslint = new ESLint({
      cwd: root,
      overrideConfigFile: configFile,
      errorOnUnmatchedPattern: false,
    });
    results = await eslint.lintFiles(["."]);
  } catch (error) {
    throw new StandardsError(
      `ESLint failed to run (check ${path.basename(configFile)}): ${errorMessage(error)}`,
    );
  }
  const acc: Accumulator = {
    errors: {},
    oversizedFiles: {},
    warnings: [],
    details,
  };
  for (const result of results) {
    const file = toPosix(path.relative(root, result.filePath));
    for (const message of result.messages) {
      if (message.severity === 2 || message.fatal)
        recordError(acc, file, message);
    }
    collectWarnings(acc, file, result);
  }
  return {
    errors: acc.errors,
    oversizedFiles: acc.oversizedFiles,
    warnings: acc.warnings,
  };
}
