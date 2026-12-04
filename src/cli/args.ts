import { StandardsError } from "../core/errors.ts";

type Command = "init" | "check" | "baseline" | "report" | "help" | "version";

export interface ParsedArgs {
  command: Command;
  flags: Set<string>;
  values: Map<string, string>;
}

const FLAGS: Record<Command, { flags: string[]; values: string[] }> = {
  init: { flags: ["--skip-baseline"], values: ["--package-spec"] },
  check: { flags: ["--update"], values: [] },
  baseline: { flags: ["--merge"], values: [] },
  report: { flags: [], values: [] },
  help: { flags: [], values: [] },
  version: { flags: [], values: [] },
};

export const USAGE = `Usage: standards <command> [options]

Commands:
  init [--skip-baseline] [--package-spec <spec>]
                         Set up configs, scripts, AGENTS.md/CLAUDE.md and the baseline
  check [--update]       Gate against .standards/baseline.json (--update tightens it)
  baseline [--merge]     Write a fresh baseline (--merge: reconcile after a rule upgrade)
  report                 Print the debt summary and top hotspots

Exit codes: 0 clean, 1 regression or formatting drift, 2 tool/config/usage error.`;

function isCommand(value: string): value is Command {
  return Object.hasOwn(FLAGS, value);
}

export function parseArgs(argv: readonly string[]): ParsedArgs {
  const [first, ...rest] = argv;
  if (first === undefined || first === "--help" || first === "-h") {
    return { command: "help", flags: new Set(), values: new Map() };
  }
  if (first === "--version" || first === "-v")
    return { command: "version", flags: new Set(), values: new Map() };
  if (!isCommand(first))
    throw new StandardsError(`Unknown command "${first}".\n\n${USAGE}`);
  const allowed = FLAGS[first];
  const flags = new Set<string>();
  const values = new Map<string, string>();
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i] as string;
    if (allowed.flags.includes(arg)) flags.add(arg);
    else if (allowed.values.includes(arg) && rest[i + 1] !== undefined)
      values.set(arg, rest[++i] as string);
    else
      throw new StandardsError(
        `Unknown or incomplete option "${arg}" for "${first}".\n\n${USAGE}`,
      );
  }
  return { command: first, flags, values };
}
