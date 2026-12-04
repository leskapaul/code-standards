#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { EXIT, StandardsError, errorMessage } from "../core/errors.ts";
import { findProjectRoot } from "../core/paths.ts";
import { parseArgs, USAGE, type ParsedArgs } from "./args.ts";
import { baselineCommand } from "./commands/baseline.ts";
import { checkCommand } from "./commands/check.ts";
import { initCommand } from "./commands/init.ts";
import { reportCommand } from "./commands/report.ts";
import { log, logError } from "./output.ts";

function packageVersion(): string {
  const manifest = JSON.parse(
    readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
  ) as {
    version: string;
  };
  return manifest.version;
}

async function dispatch(args: ParsedArgs): Promise<number> {
  if (args.command === "help") {
    log(USAGE);
    return EXIT.ok;
  }
  if (args.command === "version") {
    log(packageVersion());
    return EXIT.ok;
  }
  const root = findProjectRoot(process.cwd());
  // Tools such as dependency-cruiser resolve paths against the cwd.
  process.chdir(root);
  switch (args.command) {
    case "check":
      return checkCommand(root, { update: args.flags.has("--update") });
    case "baseline":
      return baselineCommand(root, { merge: args.flags.has("--merge") });
    case "report":
      return reportCommand(root);
    case "init":
      return initCommand(root, {
        skipBaseline: args.flags.has("--skip-baseline"),
        packageSpec:
          args.values.get("--package-spec") ?? `^${packageVersion()}`,
      });
  }
}

async function main(): Promise<void> {
  try {
    process.exitCode = await dispatch(parseArgs(process.argv.slice(2)));
  } catch (error) {
    const known = error instanceof StandardsError;
    const message = known
      ? error.message
      : `unexpected error: ${errorMessage(error)}`;
    logError(`standards: ${message}`);
    if (!known && error instanceof Error && error.stack) logError(error.stack);
    process.exitCode = EXIT.error;
  }
}

await main();
