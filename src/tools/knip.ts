import type { CountMap } from "../core/baseline.ts";
import { StandardsError } from "../core/errors.ts";
import { knipKey } from "../core/metrics.ts";
import { runNodeBin } from "./bin.ts";
import type { Details } from "./types.ts";

type KnipItem = { name?: string; line?: number } | KnipItem[];

interface KnipIssue {
  file: string;
  [type: string]: unknown;
}

interface UnusedItem {
  type: string;
  file: string;
  symbol: string;
  line?: number;
}

function itemName(item: KnipItem): string {
  if (Array.isArray(item)) return item.map(itemName).join(",");
  return item.name ?? "";
}

function parseReport(stdout: string): KnipIssue[] {
  const start = stdout.indexOf("{");
  try {
    const report = JSON.parse(stdout.slice(Math.max(start, 0))) as {
      issues?: KnipIssue[];
    };
    return report.issues ?? [];
  } catch {
    throw new StandardsError(
      `knip produced unreadable output: ${stdout.slice(0, 500)}`,
    );
  }
}

/** Row fields that describe the file rather than list issues (e.g. CODEOWNERS `owners`). */
const NON_ISSUE_FIELDS = new Set(["file", "owners"]);

/** Flattens knip's per-file issue records into one entry per unused item. */
function unusedItems(issues: readonly KnipIssue[]): UnusedItem[] {
  return issues.flatMap((issue) =>
    Object.entries(issue)
      .filter(
        (entry): entry is [string, KnipItem[]] =>
          !NON_ISSUE_FIELDS.has(entry[0]) && Array.isArray(entry[1]),
      )
      .flatMap(([type, items]) =>
        items.map((item) => ({
          type,
          file: issue.file,
          symbol: type === "files" ? "" : itemName(item),
          line: Array.isArray(item) ? undefined : item.line,
        })),
      ),
  );
}

function describe(item: UnusedItem): string {
  const location = item.line ? `${item.file}:${item.line}` : item.file;
  const symbol = item.symbol ? ` ${item.symbol}` : "";
  return `${location} unused ${item.type}${symbol}`;
}

/** Runs knip with the project's knip config; every reported item is a counted metric. */
export function runKnip(root: string, details: Details): CountMap {
  const result = runNodeBin(
    "knip",
    "knip",
    ["--reporter", "json", "--no-progress", "--no-config-hints"],
    root,
  );
  if (result.error || (result.status !== 0 && result.status !== 1)) {
    const reason = result.error?.message ?? (result.stderr || result.stdout);
    throw new StandardsError(`knip failed: ${reason.trim()}`);
  }
  const unused: CountMap = {};
  for (const item of unusedItems(parseReport(result.stdout))) {
    const key = knipKey(item.type, item.file, item.symbol);
    unused[key] = (unused[key] ?? 0) + 1;
    details.add("knip", key, describe(item));
  }
  return unused;
}
