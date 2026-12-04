import { runDepcruise } from "../tools/depcruise.ts";
import { runEslint } from "../tools/eslint.ts";
import { runJscpdScan } from "../tools/jscpd.ts";
import { runKnip } from "../tools/knip.ts";
import { runPrettierCheck } from "../tools/prettier.ts";
import { Details } from "../tools/types.ts";
import {
  BASELINE_SCHEMA_VERSION,
  pruneBaseline,
  type Baseline,
} from "./baseline.ts";

export interface Scan {
  /** Current error-level debt, in baseline shape. */
  metrics: Baseline;
  details: Details;
  /** Informational only; never gated. */
  warnings: string[];
  /** Files failing `prettier --check` (empty unless requested). */
  formatting: string[];
}

export interface ScanOptions {
  prettier: boolean;
}

/** Runs every gated tool against the project at `root` (which must be the cwd). */
export async function scanProject(
  root: string,
  options: ScanOptions,
): Promise<Scan> {
  const details = new Details();
  const eslint = await runEslint(root, details);
  const jscpd = runJscpdScan(root, details);
  const depcruise = await runDepcruise(root, details);
  const knip = runKnip(root, details);
  const formatting = options.prettier ? runPrettierCheck(root) : [];
  const metrics = pruneBaseline({
    schemaVersion: BASELINE_SCHEMA_VERSION,
    eslint: eslint.errors,
    oversizedFiles: eslint.oversizedFiles,
    jscpd: { maxPercentage: jscpd.percentage, clones: jscpd.clones },
    depcruise,
    knip,
  });
  return { metrics, details, warnings: eslint.warnings, formatting };
}
