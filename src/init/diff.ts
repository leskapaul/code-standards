const MAX_LINES = 2000;
const MAX_OUTPUT = 60;

/** Minimal line diff (LCS) rendered as `-`/`+` lines; `existing` is the user's file. */
export function lineDiff(existing: string, proposed: string): string[] {
  const a = existing.split("\n");
  const b = proposed.split("\n");
  if (a.length > MAX_LINES || b.length > MAX_LINES)
    return ["  (files differ; too large to diff)"];
  const lcs: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--) {
    const row = lcs[i] as number[];
    const below = lcs[i + 1] as number[];
    for (let j = b.length - 1; j >= 0; j--) {
      row[j] =
        a[i] === b[j]
          ? (below[j + 1] as number) + 1
          : Math.max(below[j] as number, row[j + 1] as number);
    }
  }
  const out: string[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      i++;
      j++;
    } else if (
      j >= b.length ||
      (i < a.length && (lcs[i + 1]?.[j] ?? 0) >= (lcs[i]?.[j + 1] ?? 0))
    ) {
      out.push(`- ${a[i++] ?? ""}`);
    } else {
      out.push(`+ ${b[j++] ?? ""}`);
    }
  }
  return out.length > MAX_OUTPUT
    ? [
        ...out.slice(0, MAX_OUTPUT),
        `  … ${out.length - MAX_OUTPUT} more line(s)`,
      ]
    : out;
}
