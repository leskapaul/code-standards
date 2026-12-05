# code-standards — design

A reusable, ratcheting code-quality gate for all of Paul's projects. Built so that every change
(by an AI agent or a human) leaves the code at least as clean as it found it, without periodic
big-bang refactoring iterations.

Status: aligned design (2026-12-04). Ready for v0.1 implementation. First adopter: PawOps
(`~/dev/petsitting/platform`).

## 1. Goals

- **Clean code by default.** Readable, small units, no duplication without strong justification, clear layering, no dead code.
- **Ratchet, not big bang.** New and changed code must be clean; existing debt can only shrink.
  Touching a messy file and improving it tightens the baseline automatically.
- **Tool-enforced first, prose second.** Anything a tool can check lives in config and fails
  `verify`. Only judgment calls go into `AGENTS.md`.
- **Reusable across projects** with a one-command `init`, and per-project overrides.
- **Independent of dev-orchestrator.** Works in the editor, in hand edits, in CI, and in the
  orchestrator loop (which just runs `verify_cmd`).
- **Local and private.** No external services; code never leaves the machine.

Non-goals: SonarQube itself (dashboards/history are optional, later); style debates (Prettier
decides formatting).

## 2. Background: what goes wrong (evidence from PawOps, 2026-12-03)

- Two client components of 5,472 and 4,659 lines; a 1,838-line route handler with ~10 actions.
- The same helper (`capStr`) defined in 3 files; a hard-coded tenant UUID in 4 files despite a
  constant existing; a UI action implemented twice.
- Demo fixtures used as initial React state → hydration errors and fake data shown as real.
- No ESLint config, no formatter, no written standards. `verify_cmd` checks behaviour only.

Root causes: agents make the smallest change that passes; nothing fails on structure; large files
exceed what an agent reads, so it adds rather than reuses; specs emphasise "don't break things".

## 3. Architecture

```
code-standards/                      (single npm package, installed into projects from its git URL)
  src/
    configs/
      eslint/           shared flat configs: base-ts, react, next, node
      jscpd/            duplication preset
      depcruise/        architecture-rule presets (layered: domain/infrastructure/app)
      knip/             dead-code preset
      prettier/         formatting preset
    cli/                CLI: init | check | baseline | report (exposed as bin `standards`)
  templates/
    AGENTS.md           judgment rules + per-project section
    CLAUDE.md           one line: "Follow AGENTS.md."
  tests/
    fixtures/           fixture projects for self-testing
  docs/
```

Shipped as a single TypeScript npm package (`@paul/code-standards`, compiled to `dist/` via `prepare`)
with subpath `exports` (`/eslint`, `/jscpd`, `/depcruise`, `/knip`, `/prettier`) and the `standards`
binary. Projects consume it as a dev dependency (`"@paul/code-standards": "git+https://…#vX.Y.Z"`) and
extend the presets in a few lines. Pin a tag per project; upgrade deliberately (rule changes can
add violations, see §6).

## 4. The checks (TypeScript / React / Next preset)

| Concern                     | Tool                                         | Starting rules                                                                                                                               |
| --------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Bugs & smells (Sonar rules) | ESLint + `eslint-plugin-sonarjs`             | recommended set; `cognitive-complexity` ≤ 17 per function (error at > 17)                                                                    |
| Type safety                 | `typescript-eslint`                          | recommended-type-checked + `no-explicit-any`, `no-floating-promises`, `consistent-type-imports`                                              |
| React                       | `eslint-plugin-react-hooks`, `jsx-a11y`      | recommended; hooks rules as errors                                                                                                           |
| File size                   | ESLint `max-lines`                           | **warn 1,500, error 2,000** (skip blank/comments); tests, migrations, seeds, generated files exempt                                          |
| Function size               | `max-lines-per-function`                     | warn only (React components skew it); cognitive complexity is the real gate                                                                  |
| Duplication                 | `jscpd`                                      | min 50 tokens / 8 lines; gate on total % and on new clones                                                                                   |
| Architecture                | `dependency-cruiser`                         | no cycles; `domain/` must not import `infrastructure/` or `app/`; no importing from another feature's internals                              |
| Dead code                   | `knip`                                       | unused files, exports, dependencies                                                                                                          |
| Hard-coded IDs/secrets      | ESLint `no-restricted-syntax` + project list | e.g. UUID literals outside `constants.ts` / `*.constants.ts` and tests                                                                       |
| Formatting                  | Prettier                                     | one-time `npm run format` commit on adoption; read-only `prettier --check` in gate + `format` script for builders/devs; never a review topic |

All thresholds live in the shared preset; a project may override with a comment saying why.
Warnings log and proceed; only errors are gated and ratcheted.

## 5. The ratchet

`standards check` runs every tool and compares against a single unified baseline committed in the
project: `.standards/baseline.json`. The check is **branch-agnostic** (compares the working tree
against `.standards/baseline.json`; any changes to `.standards/baseline.json` or lint configs are
visible in git diff/history and guarded by `dev-orchestrator`'s approval gate in §8).

Baseline contents (errors only — warnings log and proceed):

- ESLint: per-file, per-rule error counts (editor ESLint still surfaces existing issues when
  editing a file, reinforcing "leave it better than you found it").
- Oversized files: path → exact non-blank/non-comment line count for files exceeding the error
  threshold (2,000 lines). May only go down; a file may not newly exceed 2,000 lines.
- jscpd: total duplication % and the list of known clone fingerprints (hashed from normalized
  clone content + sorted file pair so unrelated line shifts don't cause false positives).
- dependency-cruiser: list of known violations.
- knip: list of known unused items.

Rules:

1. **Fail** on any error not in the baseline, any error count that grew, any new clone, a higher
   duplication %, a newly oversized file (> 2,000 lines), a grown oversized file, or Prettier
   formatting drift.
2. **Tighten automatically:** when counts drop, `standards check --update` rewrites the baseline
   downward. In the orchestrator flow, the builder runs it as part of its work; the reviewer
   rejects any baseline entry that grew.
3. `standards baseline` creates the first baseline (adoption) — run once by a human.
4. `standards report` prints the debt summary and top hotspots (to pick optional refactor targets).

Exit codes: 0 clean, 1 regression, 2 tool/config error. Output is concise and actionable (file,
rule, how to fix) because agents read it.

## 6. Upgrading rules

Raising a standard (new rule, lower threshold) in code-standards → bump version → in each project,
upgrade and run `standards baseline --merge` so existing occurrences go into the baseline and only
new code is held to the new rule. No project breaks on upgrade.

## 7. Written standards (`AGENTS.md` template)

Short, concrete, judgment-only. Starting list:

- Reuse before writing: search for an existing helper/component first; extend it rather than copy -- extracting out the common part if necessary.
- One component per screen/section; data loading in hooks; no business logic in components.
- Route handlers are thin: parse → authorize → call domain → map result. Logic lives in `domain/`.
- Constants and IDs live in one constants module per area; no magic values.
- Never use demo or sample data as initial UI state; show loading/empty states.
- Delete code you replace. No commented-out code, no unused exports.
- Prefer small, named functions over comments explaining long ones.
- When a file you touch is in the baseline, leave it better (the ratchet will record it).
- Tests: behaviour over implementation; one requirement tag per test where the project uses them.
- Per-project section: architecture map, conventions, commands.

`CLAUDE.md` contains one line pointing to `AGENTS.md`. Confirm whether agy reads `AGENTS.md`
automatically; if not, the orchestrator prompts reference it explicitly (§8).

## 8. dev-orchestrator integration (small, generic; lives in dev-orchestrator)

- **verify:** no change; projects add `npm run standards` to `verify_cmd`.
- **review prompt:** "If the project has `AGENTS.md`, report maintainability problems as findings:
  duplicated logic, an existing helper not reused, logic in the wrong layer, a growing hotspot."
- **implement/fix prompts:** "Follow `AGENTS.md`. The quality gate is part of verify; do not edit
  `.standards/` or lint config to make it pass."
- **deny/approval:** treat changes to `.standards/**` that loosen the baseline, and to lint/config
  presets, as approval items.
- **SPEC template:** add "Follow `AGENTS.md`; `standards check` is part of verify."
- (Unrelated but noted) the "done" email should say "converged, waiting on Qn" when questions are
  open.

## 9. `standards init`

In a project: detect stack (package.json, Next/React presence) → add dev dependencies → write
`eslint.config.mjs`, `.jscpd.json`, `.dependency-cruiser.cjs`, `knip.json`, `.prettierrc` that
extend the presets → add scripts (`lint`, `standards`, `format`) → copy `AGENTS.md` / `CLAUDE.md`
templates (never overwrite existing; print a diff) → run `standards baseline` → remind the user to
run the one-time `npm run format` commit and print the `verify_cmd` line to add. Idempotent.

## 10. Rollout

1. Build code-standards v0.1 with the TS/React/Next preset, CLI and templates. Self-test: run
   against fixture projects (clean, dirty, regression, ratchet-tighten, rule-upgrade merge,
   idempotent init).
2. Adopt in PawOps as its own iteration: init, one-time format commit, baseline, add to
   `verify_cmd`, write PawOps' `AGENTS.md` project section. Behaviour unchanged; all existing tests
   pass.
3. dev-orchestrator prompt/template changes (§8).
4. Refactors of the worst PawOps hotspots (the two giant client components,
   `dispatch/route.ts`).
5. `init` other projects. Add presets for other stacks (e.g. Python: ruff, radon/xenon,
   import-linter, vulture, jscpd) when a project needs them.

## 11. Deferred / future considerations

- Whether to add an optional SonarQube Community container for dashboards later.
- Private npm registry if git URL distribution ever becomes limiting.
