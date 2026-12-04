import type { Baseline } from "./baseline.ts";

export type Category =
  "eslint" | "oversizedFiles" | "jscpd" | "depcruise" | "knip";

/** One countable baseline entry, flattened across categories. */
export interface Metric {
  category: Category;
  key: string;
  file: string;
  subject: string;
  value: number;
}

const SEP = "|";

export function depcruiseKey(rule: string, from: string, to: string): string {
  return [rule, from, to].join(SEP);
}

export function knipKey(type: string, file: string, symbol: string): string {
  return [type, file, symbol].join(SEP);
}

function splitKey(key: string): [string, string, string] {
  const [a = "", b = "", ...rest] = key.split(SEP);
  return [a, b, rest.join(SEP)];
}

export function flattenBaseline(baseline: Baseline): Metric[] {
  const metrics: Metric[] = [];
  for (const [file, rules] of Object.entries(baseline.eslint)) {
    for (const [rule, value] of Object.entries(rules)) {
      metrics.push({
        category: "eslint",
        key: `${file}${SEP}${rule}`,
        file,
        subject: rule,
        value,
      });
    }
  }
  for (const [file, value] of Object.entries(baseline.oversizedFiles)) {
    metrics.push({
      category: "oversizedFiles",
      key: file,
      file,
      subject: "max-lines",
      value,
    });
  }
  for (const [key, value] of Object.entries(baseline.jscpd.clones)) {
    metrics.push({
      category: "jscpd",
      key,
      file: "",
      subject: `clone ${key.slice(0, 12)}`,
      value,
    });
  }
  for (const [key, value] of Object.entries(baseline.depcruise)) {
    const [rule, from, to] = splitKey(key);
    metrics.push({
      category: "depcruise",
      key,
      file: from,
      subject: `${rule} → ${to}`,
      value,
    });
  }
  for (const [key, value] of Object.entries(baseline.knip)) {
    const [type, file, symbol] = splitKey(key);
    const subject = symbol ? `${type} ${symbol}` : type;
    metrics.push({ category: "knip", key, file, subject, value });
  }
  return metrics;
}
