import type { Category } from "../core/metrics.ts";

/** Human-readable context for a metric (locations, messages), keyed by category + key. */
export class Details {
  private readonly lines = new Map<string, string[]>();

  static id(category: Category, key: string): string {
    return `${category}\u0000${key}`;
  }

  add(category: Category, key: string, line: string): void {
    const id = Details.id(category, key);
    const existing = this.lines.get(id) ?? [];
    existing.push(line);
    this.lines.set(id, existing);
  }

  get(category: Category, key: string): string[] {
    return this.lines.get(Details.id(category, key)) ?? [];
  }
}

export function toPosix(file: string): string {
  return file.split("\\").join("/");
}
