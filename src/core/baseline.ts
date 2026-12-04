import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { StandardsError } from "./errors.ts";
import { stableStringify } from "./json.ts";

export const BASELINE_SCHEMA_VERSION = 1;
export const BASELINE_PATH = path.join(".standards", "baseline.json");

export type CountMap = Record<string, number>;

/** The committed, ratcheting record of known error-level debt. */
export interface Baseline {
  schemaVersion: number;
  /** file → rule → error count (max-lines excluded; see oversizedFiles). */
  eslint: Record<string, CountMap>;
  /** file → non-blank, non-comment line count, for files over the error threshold. */
  oversizedFiles: CountMap;
  jscpd: { maxPercentage: number; clones: CountMap };
  /** `rule|from|to` → count. */
  depcruise: CountMap;
  /** `type|file|symbol` → count. */
  knip: CountMap;
}

export function emptyBaseline(): Baseline {
  return {
    schemaVersion: BASELINE_SCHEMA_VERSION,
    eslint: {},
    oversizedFiles: {},
    jscpd: { maxPercentage: 0, clones: {} },
    depcruise: {},
    knip: {},
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function countMap(value: unknown, where: string): CountMap {
  if (!isRecord(value))
    throw new StandardsError(`${where} must be an object of counts`);
  for (const [key, count] of Object.entries(value)) {
    if (!isCount(count)) {
      throw new StandardsError(
        `${where}["${key}"] must be a non-negative integer`,
      );
    }
  }
  return value as CountMap;
}

/** Validates parsed JSON as a Baseline, throwing StandardsError with a precise location. */
export function parseBaseline(raw: unknown): Baseline {
  const where = BASELINE_PATH;
  if (!isRecord(raw))
    throw new StandardsError(`${where} must contain a JSON object`);
  if (raw.schemaVersion !== BASELINE_SCHEMA_VERSION) {
    throw new StandardsError(
      `${where}: unsupported schemaVersion ${JSON.stringify(raw.schemaVersion)} (expected ${BASELINE_SCHEMA_VERSION})`,
    );
  }
  if (!isRecord(raw.eslint))
    throw new StandardsError(`${where}: "eslint" must be an object`);
  const eslint: Record<string, CountMap> = {};
  for (const [file, rules] of Object.entries(raw.eslint)) {
    eslint[file] = countMap(rules, `${where}: eslint["${file}"]`);
  }
  const jscpd = raw.jscpd;
  if (
    !isRecord(jscpd) ||
    typeof jscpd.maxPercentage !== "number" ||
    jscpd.maxPercentage < 0
  ) {
    throw new StandardsError(
      `${where}: "jscpd" must be { maxPercentage: number, clones: {...} }`,
    );
  }
  return {
    schemaVersion: BASELINE_SCHEMA_VERSION,
    eslint,
    oversizedFiles: countMap(raw.oversizedFiles, `${where}: oversizedFiles`),
    jscpd: {
      maxPercentage: jscpd.maxPercentage,
      clones: countMap(jscpd.clones, `${where}: jscpd.clones`),
    },
    depcruise: countMap(raw.depcruise, `${where}: depcruise`),
    knip: countMap(raw.knip, `${where}: knip`),
  };
}

/** Reads the baseline; an absent file is an empty baseline. Malformed content throws. */
export function readBaseline(root: string): Baseline {
  const file = path.join(root, BASELINE_PATH);
  if (!existsSync(file)) return emptyBaseline();
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new StandardsError(
      `${BASELINE_PATH} is not valid JSON: ${(error as Error).message}`,
    );
  }
  return parseBaseline(raw);
}

export function baselineExists(root: string): boolean {
  return existsSync(path.join(root, BASELINE_PATH));
}

/** Drops zero counts and empty per-file maps. */
export function pruneBaseline(baseline: Baseline): Baseline {
  const nonZero = (map: CountMap): CountMap =>
    Object.fromEntries(Object.entries(map).filter(([, count]) => count > 0));
  const eslint: Record<string, CountMap> = {};
  for (const [file, rules] of Object.entries(baseline.eslint)) {
    const kept = nonZero(rules);
    if (Object.keys(kept).length > 0) eslint[file] = kept;
  }
  return {
    schemaVersion: BASELINE_SCHEMA_VERSION,
    eslint,
    oversizedFiles: nonZero(baseline.oversizedFiles),
    jscpd: {
      maxPercentage: baseline.jscpd.maxPercentage,
      clones: nonZero(baseline.jscpd.clones),
    },
    depcruise: nonZero(baseline.depcruise),
    knip: nonZero(baseline.knip),
  };
}

export function serializeBaseline(baseline: Baseline): string {
  return stableStringify(pruneBaseline(baseline));
}

export function writeBaseline(root: string, baseline: Baseline): void {
  const file = path.join(root, BASELINE_PATH);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, serializeBaseline(baseline));
}
