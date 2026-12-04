import { createHash } from "node:crypto";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { runJscpd } from "jscpd";
import jscpdPreset, { type JscpdConfig } from "../configs/jscpd/index.ts";
import type { CountMap } from "../core/baseline.ts";
import { roundPercentage } from "../core/compare.ts";
import { compareStrings } from "../core/json.ts";
import { StandardsError, errorMessage } from "../core/errors.ts";
import { makeScratchDir } from "../core/paths.ts";
import { findConfig, readJsonConfig } from "./config-file.ts";
import { toPosix, type Details } from "./types.ts";

const JSCPD_CONFIG = ".jscpd.json";

interface CloneSide {
  name: string;
  start: number;
  end: number;
}

interface JscpdReport {
  duplicates: { firstFile: CloneSide; secondFile: CloneSide }[];
  statistics: { total: { percentage: number } };
}

export interface JscpdResult {
  percentage: number;
  clones: CountMap;
}

function positiveInteger(file: string, field: string, value: unknown): number {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) {
    return value;
  }
  throw new StandardsError(
    `Invalid config ${file}: "${field}" must be a positive integer`,
  );
}

function stringArray(file: string, field: string, value: unknown): string[] {
  if (Array.isArray(value) && value.every((v) => typeof v === "string")) {
    return value;
  }
  throw new StandardsError(
    `Invalid config ${file}: "${field}" must be an array of strings`,
  );
}

/** Preset merged with the project's .jscpd.json (ignore lists are concatenated). */
function loadJscpdConfig(root: string): JscpdConfig {
  const file = findConfig(root, [JSCPD_CONFIG]);
  if (!file) return jscpdPreset;
  const project = readJsonConfig(file);
  const name = path.basename(file);
  const config: JscpdConfig = { ...jscpdPreset };
  if (project.minTokens !== undefined) {
    config.minTokens = positiveInteger(name, "minTokens", project.minTokens);
  }
  if (project.minLines !== undefined) {
    config.minLines = positiveInteger(name, "minLines", project.minLines);
  }
  if (project.format !== undefined) {
    config.format = stringArray(name, "format", project.format);
  }
  const projectIgnore =
    project.ignore === undefined
      ? []
      : stringArray(name, "ignore", project.ignore);
  config.ignore = [...new Set([...jscpdPreset.ignore, ...projectIgnore])];
  return config;
}

function cloneSlice(root: string, side: CloneSide): string {
  const lines = readFileSync(path.join(root, side.name), "utf8").split(/\r?\n/);
  return lines.slice(side.start - 1, side.end).join("\n");
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Stable across unrelated line shifts: whitespace-normalised content + sorted file pair, no line numbers. */
export function cloneFingerprint(
  contents: [string, string],
  files: [string, string],
): string {
  const content =
    contents.map(normalizeWhitespace).toSorted(compareStrings)[0] ?? "";
  const pair = files.toSorted(compareStrings);
  return createHash("sha256")
    .update([content, ...pair].join("\u0000"))
    .digest("hex");
}

function readReport(dir: string): JscpdReport {
  try {
    return JSON.parse(
      readFileSync(path.join(dir, "jscpd-report.json"), "utf8"),
    ) as JscpdReport;
  } catch (error) {
    throw new StandardsError(
      `jscpd produced no readable report: ${errorMessage(error)}`,
    );
  }
}

function invokeJscpd(
  root: string,
  config: JscpdConfig,
  outDir: string,
): JscpdReport {
  const args = [
    "--min-tokens",
    String(config.minTokens),
    "--min-lines",
    String(config.minLines),
    "--ignore",
    config.ignore.join(","),
    "--format",
    (config.format ?? ["javascript", "typescript", "jsx", "tsx"]).join(","),
    "--reporters",
    "json",
    "--output",
    outDir,
    "--silent",
    "--no-colors",
    ".",
  ];
  let result;
  try {
    result = runJscpd(args, {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, JSCPD_NO_TIPS: "1" },
    });
  } catch (error) {
    throw new StandardsError(`jscpd is unavailable: ${errorMessage(error)}`);
  }
  if (result.error || result.status !== 0) {
    const reason = result.error?.message ?? (result.stderr || result.stdout);
    throw new StandardsError(`jscpd failed: ${reason.trim()}`);
  }
  return readReport(outDir);
}

export function runJscpdScan(root: string, details: Details): JscpdResult {
  const config = loadJscpdConfig(root);
  const outDir = makeScratchDir(root);
  try {
    const report = invokeJscpd(root, config, outDir);
    const clones: CountMap = {};
    for (const { firstFile, secondFile } of report.duplicates) {
      const sides = [firstFile, secondFile].map((side) => ({
        ...side,
        name: toPosix(side.name),
      }));
      const [a, b] = sides as [CloneSide, CloneSide];
      const key = cloneFingerprint(
        [cloneSlice(root, a), cloneSlice(root, b)],
        [a.name, b.name],
      );
      clones[key] = (clones[key] ?? 0) + 1;
      details.add(
        "jscpd",
        key,
        `${a.name}:${a.start}-${a.end} ≡ ${b.name}:${b.start}-${b.end}`,
      );
    }
    return {
      percentage: roundPercentage(report.statistics.total.percentage),
      clones,
    };
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}
