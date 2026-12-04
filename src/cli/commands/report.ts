import {
  readBaseline,
  baselineExists,
  BASELINE_PATH,
} from "../../core/baseline.ts";
import { compareStrings } from "../../core/json.ts";
import { EXIT } from "../../core/errors.ts";
import { flattenBaseline, type Category } from "../../core/metrics.ts";
import { log } from "../output.ts";

const TOP = 10;

function top(entries: [string, number][]): [string, number][] {
  return entries
    .toSorted(([fa, a], [fb, b]) => b - a || compareStrings(fa, fb))
    .slice(0, TOP);
}

/** Debt summary per tool plus the top hotspot files. */
export function reportCommand(root: string): number {
  if (!baselineExists(root)) {
    log(`No ${BASELINE_PATH}: no recorded debt.`);
    return EXIT.ok;
  }
  const baseline = readBaseline(root);
  const metrics = flattenBaseline(baseline);
  const total = (category: Category): number =>
    metrics
      .filter((metric) => metric.category === category)
      .reduce((sum, metric) => sum + metric.value, 0);
  log(`Debt summary (${BASELINE_PATH})`);
  log(
    `  eslint      ${total("eslint")} error(s) in ${Object.keys(baseline.eslint).length} file(s)`,
  );
  log(
    `  file-size   ${Object.keys(baseline.oversizedFiles).length} oversized file(s)`,
  );
  log(
    `  jscpd       ${total("jscpd")} clone(s), ${baseline.jscpd.maxPercentage}% duplication`,
  );
  log(`  depcruise   ${total("depcruise")} violation(s)`);
  log(`  knip        ${total("knip")} unused item(s)`);

  const byErrors = top(
    Object.entries(baseline.eslint).map(([file, rules]) => [
      file,
      Object.values(rules).reduce((sum, count) => sum + count, 0),
    ]),
  );
  if (byErrors.length > 0) {
    log("Top hotspots by ESLint errors:");
    for (const [file, count] of byErrors)
      log(`  ${String(count).padStart(5)}  ${file}`);
  }
  const bySize = top(Object.entries(baseline.oversizedFiles));
  if (bySize.length > 0) {
    log("Oversized files (code lines):");
    for (const [file, lines] of bySize)
      log(`  ${String(lines).padStart(5)}  ${file}`);
  }
  return EXIT.ok;
}
