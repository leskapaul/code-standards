import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { StandardsError, errorMessage } from "../core/errors.ts";

/** First of `candidates` that exists in `root`, or undefined. */
export function findConfig(
  root: string,
  candidates: readonly string[],
): string | undefined {
  return candidates
    .map((name) => path.join(root, name))
    .find((file) => existsSync(file));
}

export function readJsonConfig(file: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (
      parsed === null ||
      typeof parsed !== "object" ||
      Array.isArray(parsed)
    ) {
      throw new Error("expected a JSON object");
    }
    return parsed as Record<string, unknown>;
  } catch (error) {
    throw new StandardsError(
      `Invalid config ${path.basename(file)}: ${errorMessage(error)}`,
    );
  }
}
