import type { Change, Comparison } from "../core/compare.ts";
import { CATEGORY_LABELS, hintFor } from "../core/hints.ts";
import type { Scan } from "../core/scan.ts";

const MAX_DETAIL_LINES = 5;
const MAX_WARNINGS = 20;

export function log(line = ""): void {
  process.stdout.write(`${line}\n`);
}

export function logError(line: string): void {
  process.stderr.write(`${line}\n`);
}

function describeChange(change: Change): string {
  const where = change.file ? `${change.file}  ` : "";
  const counts = `current ${change.current} vs baseline ${change.baseline}`;
  return `${CATEGORY_LABELS[change.category]}  ${where}${change.subject}  (${counts})`;
}

export function printRegressions(
  comparison: Comparison,
  scan: Scan,
  duplicationRegressed: boolean,
): void {
  for (const change of comparison.regressions) {
    log(`✖ ${describeChange(change)}`);
    for (const detail of scan.details
      .get(change.category, change.key)
      .slice(0, MAX_DETAIL_LINES)) {
      log(`    ${detail}`);
    }
    log(`    fix: ${hintFor(change.category, change.subject)}`);
  }
  if (duplicationRegressed) {
    const { baseline, current } = comparison.duplication;
    log(`✖ jscpd  duplication ${current}% vs baseline ${baseline}%`);
    log(`    fix: ${hintFor("jscpd", "")}`);
  }
}

export function printFormatting(files: readonly string[]): void {
  for (const file of files) log(`✖ prettier  ${file}  formatting drift`);
  if (files.length > 0)
    log("    fix: run `npm run format` (prettier --write .)");
}

export function printWarnings(warnings: readonly string[]): void {
  if (warnings.length === 0) return;
  log(`⚠ ${warnings.length} warning(s) (informational, not gated):`);
  for (const warning of warnings.slice(0, MAX_WARNINGS)) log(`    ${warning}`);
  if (warnings.length > MAX_WARNINGS)
    log(`    … ${warnings.length - MAX_WARNINGS} more`);
}

export function printImprovements(
  changes: readonly Change[],
  verb: string,
): void {
  for (const change of changes) log(`  ${verb} ${describeChange(change)}`);
}
