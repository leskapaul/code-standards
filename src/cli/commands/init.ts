import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { baselineExists, BASELINE_PATH } from "../../core/baseline.ts";
import { EXIT, StandardsError } from "../../core/errors.ts";
import {
  describeStack,
  detectStack,
  type PackageJson,
} from "../../init/detect.ts";
import { lineDiff } from "../../init/diff.ts";
import {
  EQUIVALENT_CONFIGS,
  PACKAGE_NAME,
  SCRIPTS,
  starterConfigs,
} from "../../init/starters.ts";
import { log } from "../output.ts";
import { baselineCommand } from "./baseline.ts";

export interface InitOptions {
  skipBaseline: boolean;
  packageSpec: string;
}

const TEMPLATES_DIR = fileURLToPath(
  new URL("../../../templates/", import.meta.url),
);
const TEMPLATES = ["AGENTS.md", "CLAUDE.md"];

function readPackageJson(file: string): PackageJson {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as PackageJson;
  } catch (error) {
    throw new StandardsError(
      `Cannot read package.json: ${(error as Error).message}`,
    );
  }
}

/** Creates `file` with `content`; never overwrites. Prints a diff when an existing file differs. */
function writeOnce(root: string, name: string, content: string): void {
  const file = path.join(root, name);
  const equivalent = (EQUIVALENT_CONFIGS[name] ?? []).find((other) =>
    existsSync(path.join(root, other)),
  );
  if (!existsSync(file) && equivalent) {
    log(
      `  kept existing ${equivalent} (not adding ${name}; extend ${PACKAGE_NAME} there)`,
    );
    return;
  }
  if (!existsSync(file)) {
    writeFileSync(file, content);
    log(`  created ${name}`);
    return;
  }
  const existing = readFileSync(file, "utf8");
  if (existing === content) {
    log(`  unchanged ${name}`);
    return;
  }
  log(
    `  kept existing ${name} (differs from the code-standards starter; not overwritten):`,
  );
  for (const line of lineDiff(existing, content)) log(`    ${line}`);
}

function updatePackageJson(root: string, pkg: PackageJson, spec: string): void {
  const original = JSON.stringify(pkg);
  const inDeps =
    PACKAGE_NAME in (pkg.dependencies ?? {}) ||
    PACKAGE_NAME in (pkg.devDependencies ?? {});
  if (!inDeps)
    pkg.devDependencies = { ...pkg.devDependencies, [PACKAGE_NAME]: spec };
  const scripts = { ...pkg.scripts };
  for (const [name, command] of Object.entries(SCRIPTS)) {
    if (scripts[name] === undefined) scripts[name] = command;
    else if (scripts[name] !== command) {
      log(
        `  kept existing script "${name}": "${scripts[name]}" (code-standards suggests "${command}")`,
      );
    }
  }
  pkg.scripts = scripts;
  if (JSON.stringify(pkg) === original) {
    log("  unchanged package.json");
    return;
  }
  writeFileSync(
    path.join(root, "package.json"),
    `${JSON.stringify(pkg, null, 2)}\n`,
  );
  const added = inDeps ? "" : ` (added ${PACKAGE_NAME}; run npm install)`;
  log(`  updated package.json${added}`);
}

/** Sets a project up: configs, scripts, AGENTS.md/CLAUDE.md, initial baseline. Idempotent. */
export async function initCommand(
  root: string,
  options: InitOptions,
): Promise<number> {
  const pkgFile = path.join(root, "package.json");
  if (!existsSync(pkgFile))
    throw new StandardsError(`No package.json in ${root}`);
  const pkg = readPackageJson(pkgFile);
  const stack = detectStack(root, pkg);
  log(`Detected stack: ${describeStack(stack)}`);
  updatePackageJson(root, pkg, options.packageSpec);
  for (const [name, content] of Object.entries(await starterConfigs(stack)))
    writeOnce(root, name, content);
  for (const name of TEMPLATES)
    writeOnce(root, name, readFileSync(path.join(TEMPLATES_DIR, name), "utf8"));

  if (options.skipBaseline) log("Skipped baseline (--skip-baseline).");
  else if (baselineExists(root))
    log(
      `Kept existing ${BASELINE_PATH} (use \`standards baseline --merge\` after upgrades).`,
    );
  else await baselineCommand(root, { merge: false });

  log("");
  log("Next steps:");
  log(
    '  1. Run `npm run format` once and commit it on its own ("adopt prettier").',
  );
  log("  2. Add the gate to verify_cmd: npm run standards");
  return EXIT.ok;
}
