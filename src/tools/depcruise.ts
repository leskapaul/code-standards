import {
  cruise,
  type ICruiseOptions,
  type ICruiseResult,
  type IViolation,
} from "dependency-cruiser";
import extractDepcruiseOptions from "dependency-cruiser/config-utl/extract-depcruise-options";
import extractTSConfig from "dependency-cruiser/config-utl/extract-ts-config";
import depcruisePreset from "../configs/depcruise/index.ts";
import type { CountMap } from "../core/baseline.ts";
import { StandardsError, errorMessage } from "../core/errors.ts";
import { depcruiseKey } from "../core/metrics.ts";
import { findConfig } from "./config-file.ts";
import type { Details } from "./types.ts";

const DEPCRUISE_CONFIGS = [
  ".dependency-cruiser.cjs",
  ".dependency-cruiser.js",
  ".dependency-cruiser.mjs",
  ".dependency-cruiser.json",
] as const;

async function loadOptions(root: string): Promise<ICruiseOptions> {
  const file = findConfig(root, DEPCRUISE_CONFIGS);
  if (!file) {
    const { options, ...ruleSet } = depcruisePreset;
    return { ...options, ruleSet };
  }
  try {
    return await extractDepcruiseOptions(file);
  } catch (error) {
    throw new StandardsError(
      `Invalid dependency-cruiser config ${file}: ${errorMessage(error)}`,
    );
  }
}

function cycleTarget(violation: IViolation): string {
  if (!violation.cycle?.length) return violation.to;
  return violation.cycle.map((step) => step.name).join(" → ");
}

/** Cruises the project (cwd must be the project root) and counts rule violations. */
export async function runDepcruise(
  root: string,
  details: Details,
): Promise<CountMap> {
  // Drop any configured outputType so cruise() returns a result object, not a report string.
  const options = await loadOptions(root);
  delete options.outputType;
  const tsConfigFile =
    options.tsConfig?.fileName ?? findConfig(root, ["tsconfig.json"]);
  let result: ICruiseResult;
  try {
    const tsConfig = tsConfigFile ? extractTSConfig(tsConfigFile) : undefined;
    const output = await cruise(
      ["."],
      {
        ...options,
        validate: true,
        ...(tsConfigFile ? { tsConfig: { fileName: tsConfigFile } } : {}),
      },
      undefined,
      tsConfig ? { tsConfig } : undefined,
    );
    result = output.output as ICruiseResult;
  } catch (error) {
    throw new StandardsError(
      `dependency-cruiser failed: ${errorMessage(error)}`,
    );
  }
  const violations: CountMap = {};
  for (const violation of result.summary.violations) {
    if (violation.rule.severity !== "error") continue;
    const key = depcruiseKey(
      violation.rule.name,
      violation.from,
      cycleTarget(violation),
    );
    violations[key] = (violations[key] ?? 0) + 1;
    details.add("depcruise", key, `${violation.from} → ${violation.to}`);
  }
  return violations;
}
