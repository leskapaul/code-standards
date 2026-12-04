# Spec: code-standards v0.1

## Context
Read [DESIGN.md](../DESIGN.md) first — it is the aligned design document for this project.
Implement Rollout Step 1 from `DESIGN.md` (§10): `code-standards` v0.1 with the TypeScript / React / Next / Node presets, the `standards` CLI, `AGENTS.md` / `CLAUDE.md` templates, and a fixture-based automated test suite.

## Goal
Build `@paul/code-standards` v0.1: a single, reusable npm package (installable from a git URL) that enforces clean-code standards through a branch-agnostic, ratcheting `.standards/baseline.json` gate so new and changed code stays clean while legacy debt can only shrink.

## Requirements

### 1. Package & Exports
- Single npm package named `@paul/code-standards` (`version: "0.1.0"`, `"type": "module"`), written in TypeScript (`strict: true`) and compiled to `dist/`.
- `"prepare": "npm run build"` so installing via `git+ssh://…#vX.Y.Z` or `file:` compiles cleanly.
- Expose `bin`: `"standards": "./dist/cli/index.js"` (with `#!/usr/bin/env node` shebang and executable permissions).
- Expose subpath `exports`:
  - `@paul/code-standards/eslint` (exporting composable flat-config presets/factories for `baseTs`, `react`, `next`, `node`, and a `createConfig` helper)
  - `@paul/code-standards/jscpd`
  - `@paul/code-standards/depcruise`
  - `@paul/code-standards/knip`
  - `@paul/code-standards/prettier`
- Declare runtime dependencies for the underlying tools (`eslint`, `typescript-eslint`, `eslint-plugin-sonarjs`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`, `@next/eslint-plugin-next`, `jscpd`, `dependency-cruiser`, `knip`, `prettier`) so consuming projects get a working toolchain on install.

### 2. Shared Config Presets (`src/configs/`)
- **ESLint (`src/configs/eslint/`)**:
  - `baseTs`: ESLint recommended + `typescript-eslint` `recommended-type-checked` (`projectService: true`) + `no-explicit-any` (error), `no-floating-promises` (error), `consistent-type-imports` (error).
  - `eslint-plugin-sonarjs` recommended set with `sonarjs/cognitive-complexity` as **error at > 17**.
  - File size (`max-lines`, skipping blank lines and comments): **warn at > 1,500**, **error at > 2,000**. Exempt tests (`**/*.test.*`, `**/*.spec.*`, `**/__tests__/**`), migrations (`**/migrations/**`), seeds (`**/seeds/**`, `**/seed.*`), and generated files (`**/generated/**`, `**/*.generated.*`, `**/*.d.ts`).
  - Function size (`max-lines-per-function`): **warn only**.
  - Hard-coded IDs: `no-restricted-syntax` **error** for UUID string literals (`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`, case-insensitive) outside `constants.ts`, `*.constants.ts`, and test files; support optional extra project-defined restricted patterns.
  - `react`: `eslint-plugin-react-hooks` (recommended, hooks rules as errors) + `eslint-plugin-jsx-a11y` (recommended).
  - `next`: `@next/eslint-plugin-next` (recommended + core-web-vitals).
  - `node`: Node.js globals/environment rules.
  - Default ignores: `node_modules/`, `dist/`, `.next/`, `build/`, `coverage/`, `.standards/`.
- **jscpd (`src/configs/jscpd/`)**: min 50 tokens / 8 lines; ignores `node_modules`, `dist`, `.next`, `build`, `coverage`, `.standards`.
- **dependency-cruiser (`src/configs/depcruise/`)**:
  - No circular dependencies (`error`).
  - Layering: `domain/` must not import `infrastructure/` or `app/` (`error`).
  - Feature isolation: no importing from another feature's internals (e.g., `features/<A>/` importing non-entry internal files of `features/<B>/`) (`error`).
  - Must work cleanly on repos that don't yet contain `domain/`, `infrastructure/`, `app/`, or `features/` directories.
- **knip (`src/configs/knip/`)**: unused files, exports, and dependencies preset.
- **Prettier (`src/configs/prettier/`)**: clean default formatting preset.

### 3. Unified Baseline & Ratchet Engine (`.standards/baseline.json`)
- Single committed JSON file `.standards/baseline.json` with schema version and deterministic sorting (sorted keys and arrays for clean git diffs).
- **Branch-agnostic** (compares the working tree against `.standards/baseline.json` only; no git-ref tamper checks or override files).
- **Errors only** are gated and ratcheted; warnings are printed as informational output and never fail `check` or enter `.standards/baseline.json`.
- Baseline tracks:
  1. `eslint`: per-file, per-rule error counts (excluding `max-lines`, which is tracked under `oversizedFiles`).
  2. `oversizedFiles`: relative path → exact non-blank/non-comment line count for files exceeding the error threshold (2,000 lines; respecting the same exemptions as ESLint). Any new file > 2,000 lines or any increase in a tracked file's line count fails.
  3. `jscpd`: `maxPercentage` (number) and `clones` map (`fingerprint` → count), where `fingerprint` is a SHA-256 hash of normalized clone content + sorted file pair `(fileA, fileB)` so unrelated line-number shifts do not cause false regressions.
  4. `depcruise`: known violations (deterministic keys capturing rule + from + to / cycle).
  5. `knip`: known unused items (deterministic keys capturing kind + file + symbol/dependency).
- **Prettier** is NOT baselined: `standards check` runs `prettier --check` read-only and fails on formatting drift.

### 4. CLI (`standards`)
- **`standards init`**:
  - Detect stack from `package.json` (TypeScript, React, Next, Node).
  - Add `@paul/code-standards` to `devDependencies` (if absent) and add `lint`, `standards`, and `format` scripts to `package.json` without clobbering existing unrelated scripts.
  - Write thin starter configs (`eslint.config.mjs`, `.jscpd.json`, `.dependency-cruiser.cjs`, `knip.json`, `.prettierrc.mjs` or `.prettierrc`) extending `@paul/code-standards/*`. Never overwrite customized existing files; if an existing file differs, keep it and print a clear diff/notice.
  - Copy `templates/AGENTS.md` and `templates/CLAUDE.md` — never overwrite existing files; print a diff if an existing file differs.
  - Run `standards baseline` (support `--skip-baseline` / `--skip-install` flags if helpful for automation/tests).
  - Print a reminder to run the one-time `npm run format` adoption commit and print the `verify_cmd` snippet (`npm run standards`).
  - Must be idempotent (running twice makes no spurious changes).
- **`standards check [--update]`**:
  - Run ESLint, oversized-file measurement, jscpd, dependency-cruiser, knip, and Prettier `--check`, comparing against `.standards/baseline.json` (if `.standards/baseline.json` is absent, treat the baseline as empty).
  - Exit codes: `0` clean, `1` regression or formatting drift, `2` tool/config/CLI/malformed-baseline error.
  - Concise, actionable output on failure: tool, file path, rule/symbol, current vs. baseline, and brief fix hint.
  - With `--update`: if the check has **no regressions**, rewrite `.standards/baseline.json` strictly downward for any metrics that improved (removing zeroed entries) and report what tightened. If there *is* a regression, exit `1` and leave `.standards/baseline.json` untouched.
- **`standards baseline [--merge]`**:
  - Without `--merge`: scan the project and write a fresh `.standards/baseline.json`.
  - With `--merge`: reconcile existing `.standards/baseline.json` with the current scan (used after upgrading `@paul/code-standards` to a stricter rule set) — absorb current violations from newly added/stricter rules, prune resolved entries, write `.standards/baseline.json`, and print a summary of added vs. pruned items.
- **`standards report`**:
  - Print a concise debt summary per tool and top hotspot files (by error count and oversized line count) from `.standards/baseline.json`.

### 5. Templates (`templates/`)
- `templates/AGENTS.md`: concise, judgment-only written standards matching `DESIGN.md` §7, with a `## Project-specific` placeholder section (architecture map, conventions, commands).
- `templates/CLAUDE.md`: single line `Follow AGENTS.md.`

## Constraints
- Node.js 24+ / npm, TypeScript (`strict: true`), ESM.
- Strictly local and private: no network calls during CLI execution or tests.
- Keep all code modular, clean, and well-structured; dogfood our own standards (this repo itself must build cleanly and pass its own lint/format checks with zero debt).
- Do not modify or create files outside this repository directory.
- Do not run `git push` or modify remote repositories.

## Verification criteria
`verify_cmd` is `npm run build && npm test`. Every item below must be covered by automated tests (using `node --test` or `vitest`, printing real test counts so `fail_on_zero_tests` succeeds):

- [ ] **Build & typecheck:** `npm run build` compiles TypeScript to `dist/` with zero errors (`tsc --noEmit` clean) and `dist/cli/index.js` is executable.
- [ ] **Clean fixture:** A clean TS/React project passes `standards check` with exit code `0`. A file between 1,501 and 2,000 non-blank/non-comment lines produces a warning and still exits `0`.
- [ ] **Dirty fixture & initial baseline:** `standards baseline` on a fixture containing ESLint errors (cognitive-complexity > 17, `no-explicit-any`, `no-floating-promises`, hard-coded UUID outside constants, React hooks violation), an oversized file (> 2,000 non-blank/non-comment lines), jscpd clones, dependency-cruiser violations (cycle + `domain/` → `infrastructure/`), and knip unused exports generates a valid, deterministically sorted `.standards/baseline.json`, after which `standards check` (once formatted) exits `0`.
- [ ] **Exemptions:** Test files, migrations, seeds, and generated files are exempt from `max-lines`; `constants.ts` and tests are exempt from the UUID literal rule.
- [ ] **Regression detection (all exit code `1` with actionable file/rule output):**
  - Adding a new ESLint error or increasing an existing file/rule error count fails.
  - Newly exceeding 2,000 code lines or growing an already-baselined oversized file by +1 code line fails.
  - Adding a new jscpd clone or increasing duplication % fails; shifting line numbers of an existing clone (by inserting unrelated lines above it) still passes with exit `0`.
  - Adding a new dependency-cruiser violation fails.
  - Adding a new knip unused export/file fails.
  - Introducing Prettier formatting drift fails.
- [ ] **Ratchet tightening (`standards check --update`):**
  - Fixing an ESLint error, shrinking an oversized file, removing a clone, fixing a depcruise violation, or removing an unused export causes `standards check --update` to exit `0` and strictly tighten `.standards/baseline.json`; re-introducing the fixed issue then fails `standards check` with exit `1`.
  - Running `standards check --update` when a regression is present exits `1` and does NOT mutate `.standards/baseline.json`.
- [ ] **Rule-upgrade merge (`standards baseline --merge`):** Absorbs newly detected violations from a stricter rule while pruning resolved entries, so subsequent `standards check` exits `0`.
- [ ] **`standards init`:** Detects stack (TS/React/Next), writes preset-extending configs, updates `package.json` scripts, copies `AGENTS.md` and `CLAUDE.md`, generates `.standards/baseline.json`, is idempotent on a second run, and does NOT overwrite modified existing configs or `AGENTS.md` (prints a diff/notice instead).
- [ ] **`standards report`:** Prints debt summary and top hotspots from `.standards/baseline.json` and exits `0`.
- [ ] **Error handling (exit code `2`):** Malformed `.standards/baseline.json`, missing/broken config, or invalid CLI command exits with code `2`.
- [ ] **Self-check:** The `code-standards` repo itself passes its own ESLint, Prettier, and `standards check` with zero baseline debt.

## Out of scope
- Git-ref tamper resistance (`--against <ref>`) and `.standards/overrides.json` (intentionally omitted; branch-agnostic only).
- Adoption in PawOps or edits to `dev-orchestrator` prompts/templates (Rollout Steps 2–4).
- Python or other non-JS/TS presets (Rollout Step 5).
- SonarQube Community container / dashboards and private npm registry setup.
