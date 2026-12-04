import {
  readBaseline,
  writeBaseline,
  BASELINE_PATH,
} from "../../core/baseline.ts";
import {
  compareBaselines,
  duplicationImproved,
  duplicationRegressed,
} from "../../core/compare.ts";
import { EXIT } from "../../core/errors.ts";
import { scanProject } from "../../core/scan.ts";
import {
  log,
  printFormatting,
  printImprovements,
  printRegressions,
  printWarnings,
} from "../output.ts";

export interface CheckOptions {
  update: boolean;
}

/** Gate: fails on any error-level debt above the baseline or on formatting drift. */
export async function checkCommand(
  root: string,
  options: CheckOptions,
): Promise<number> {
  const baseline = readBaseline(root);
  const scan = await scanProject(root, { prettier: true });
  printWarnings(scan.warnings);
  const comparison = compareBaselines(baseline, scan.metrics);
  const dupRegressed = duplicationRegressed(comparison);
  const regressionCount =
    comparison.regressions.length + (dupRegressed ? 1 : 0);
  if (regressionCount > 0 || scan.formatting.length > 0) {
    log(
      `standards check: FAILED (${regressionCount} regression(s), ${scan.formatting.length} unformatted file(s))`,
    );
    printRegressions(comparison, scan, dupRegressed);
    printFormatting(scan.formatting);
    if (options.update)
      log(`${BASELINE_PATH} was NOT updated (fix the failures first).`);
    return EXIT.regression;
  }
  const improved =
    comparison.improvements.length > 0 || duplicationImproved(comparison);
  if (improved && options.update) {
    writeBaseline(root, scan.metrics);
    log(`Tightened ${BASELINE_PATH}:`);
    printImprovements(comparison.improvements, "↓");
    if (duplicationImproved(comparison)) {
      log(
        `  ↓ jscpd duplication ${comparison.duplication.baseline}% → ${comparison.duplication.current}%`,
      );
    }
  } else if (improved) {
    log(
      `Debt went down. Run \`standards check --update\` to tighten ${BASELINE_PATH}.`,
    );
  }
  log("standards check: OK");
  return EXIT.ok;
}
