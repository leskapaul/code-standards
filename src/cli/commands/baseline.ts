import {
  readBaseline,
  writeBaseline,
  BASELINE_PATH,
  type Baseline,
} from "../../core/baseline.ts";
import { compareBaselines } from "../../core/compare.ts";
import { EXIT } from "../../core/errors.ts";
import { flattenBaseline } from "../../core/metrics.ts";
import { scanProject } from "../../core/scan.ts";
import { log, printImprovements } from "../output.ts";

export interface BaselineOptions {
  merge: boolean;
}

function summarize(baseline: Baseline): string {
  const metrics = flattenBaseline(baseline);
  const count = (category: string): number =>
    metrics
      .filter((metric) => metric.category === category)
      .reduce((sum, metric) => sum + metric.value, 0);
  return [
    `eslint errors: ${count("eslint")}`,
    `oversized files: ${Object.keys(baseline.oversizedFiles).length}`,
    `clones: ${count("jscpd")} (${baseline.jscpd.maxPercentage}%)`,
    `depcruise: ${count("depcruise")}`,
    `knip: ${count("knip")}`,
  ].join(", ");
}

/** Writes a fresh baseline, or (--merge) reconciles the existing one with the current scan. */
export async function baselineCommand(
  root: string,
  options: BaselineOptions,
): Promise<number> {
  const previous = options.merge ? readBaseline(root) : undefined;
  const scan = await scanProject(root, { prettier: false });
  writeBaseline(root, scan.metrics);
  log(`Wrote ${BASELINE_PATH}: ${summarize(scan.metrics)}`);
  if (previous) {
    const { regressions, improvements } = compareBaselines(
      previous,
      scan.metrics,
    );
    log(
      `Merged: ${regressions.length} added/raised, ${improvements.length} pruned/lowered.`,
    );
    printImprovements(regressions, "+");
    printImprovements(improvements, "-");
  }
  return EXIT.ok;
}
