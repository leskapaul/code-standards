import type { Baseline } from "./baseline.ts";
import { flattenBaseline, type Category, type Metric } from "./metrics.ts";

export interface Change {
  category: Category;
  key: string;
  file: string;
  subject: string;
  baseline: number;
  current: number;
}

export interface Comparison {
  regressions: Change[];
  improvements: Change[];
  duplication: { baseline: number; current: number };
}

/** Percentages are stored and compared at 2-decimal precision. */
export function roundPercentage(value: number): number {
  return Math.round(value * 100) / 100;
}

function indexMetrics(metrics: Metric[]): Map<string, Metric> {
  return new Map(
    metrics.map((metric) => [`${metric.category}\u0000${metric.key}`, metric]),
  );
}

export function compareBaselines(
  baseline: Baseline,
  current: Baseline,
): Comparison {
  const before = indexMetrics(flattenBaseline(baseline));
  const after = indexMetrics(flattenBaseline(current));
  const regressions: Change[] = [];
  const improvements: Change[] = [];
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(id);
    const now = after.get(id);
    const metric = (now ?? old) as Metric;
    const change: Change = {
      category: metric.category,
      key: metric.key,
      file: metric.file,
      subject: metric.subject,
      baseline: old?.value ?? 0,
      current: now?.value ?? 0,
    };
    if (change.current > change.baseline) regressions.push(change);
    else if (change.current < change.baseline) improvements.push(change);
  }
  return {
    regressions,
    improvements,
    duplication: {
      baseline: roundPercentage(baseline.jscpd.maxPercentage),
      current: roundPercentage(current.jscpd.maxPercentage),
    },
  };
}

export function duplicationRegressed(comparison: Comparison): boolean {
  return comparison.duplication.current > comparison.duplication.baseline;
}

export function duplicationImproved(comparison: Comparison): boolean {
  return comparison.duplication.current < comparison.duplication.baseline;
}
