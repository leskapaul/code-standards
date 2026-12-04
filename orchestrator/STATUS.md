# Status

_Maintained by the builder agent._

| Task | State | Notes |
|------|-------|-------|
| Package scaffold (`@paul/code-standards` 0.1.0, ESM, strict TS, `bin`, subpath `exports`, `prepare`) | done | `package.json`, `tsconfig.json` (typecheck src+tests), `tsconfig.build.json` (emit `dist/`) |
| ESLint presets `baseTs` / `react` / `next` / `node` / `createConfig` | done | `src/configs/eslint/` |
| jscpd / dependency-cruiser / knip / Prettier presets | done | `src/configs/{jscpd,depcruise,knip,prettier}/` |
| Baseline model (schema v1, deterministic sort, validation) | done | `src/core/baseline.ts`, `src/core/json.ts` |
| Ratchet comparison and tightening | done | `src/core/compare.ts`, `src/core/metrics.ts` |
| Tool runners (ESLint, jscpd, depcruise, knip, Prettier `--check`) | done | `src/tools/` |
| CLI `check [--update]`, `baseline [--merge]`, `report`, `init` | done | `src/cli/` |
| Templates `AGENTS.md` / `CLAUDE.md` | done | `templates/` |
| Fixtures (clean, dirty) and test suite (`node --test`) | done | `tests/`; 60 tests |
| Round 2: fix review-r01 findings | done | see "Review findings (round 1)" below |
| Round 3: apply human answers Q1–Q4 | done | Q1–Q3 confirm existing choices (`^0.1.0`, 150 lines, Prettier defaults); Q4: `DESIGN.md` formatted, exclusion removed |
| Self-check (repo passes its own ESLint/Prettier/`standards check` with zero debt) | done | `tests/self-check.test.ts` |

## Assumptions (conservative choices; easy to change)

1. **File-size warning rule.** Core `max-lines` is the **error** at >2,000 (tracked under `oversizedFiles`; the line count is read from ESLint's message so it matches the editor exactly). The 1,500 **warning** is the same core rule registered again as `code-standards/max-lines-warn` (via `eslint/use-at-your-own-risk`, with a justified disable comment for `sonarjs/deprecation`).
2. **`max-lines-per-function`** warns above 150 code lines. The spec says "warn only" but gives no threshold.
3. **Prettier preset** = Prettier's defaults, stated explicitly (80 cols, double quotes, trailing commas "all").
4. **JSON configs can't `extend`.** `.jscpd.json` and `knip.json` written by `init` contain the preset values. `standards check` merges the project's `.jscpd.json` over the jscpd preset (`ignore` lists are concatenated). The knip preset turns on knip's eslint, prettier and dependency-cruiser plugins and ignores the `eslint`/`prettier` binaries, because those come in transitively.
5. **`init` never runs `npm install`** (no network). It adds `@paul/code-standards` to `devDependencies` only if it is missing, with spec `^0.1.0` by default (`--package-spec <spec>` overrides). It tells the user to run `npm install`.
6. **`init` never clobbers anything**:
   - It keeps existing scripts with the same name (e.g. `lint: next lint`) and prints a notice.
   - It skips a starter when an equivalent config already exists under another name (e.g. `.prettierrc`).
   - It skips the baseline step if `.standards/baseline.json` already exists.
7. **`baseline --merge`** writes the current scan, the same as a fresh baseline, and prints a summary of added/raised and pruned/lowered entries. A stricter rule can raise counts on existing keys, so merge has to accept increases.
8. **`check --update`**: formatting drift counts as a failure, so the baseline is not written. If nothing improved, the file is not rewritten.
9. **Missing configs**:
   - A missing `eslint.config.*` in the project root exits 2. This stops ESLint from silently using a parent directory's config.
   - A missing `.dependency-cruiser.*`, `.jscpd.json` or `knip.json` falls back to the preset or the tool's defaults.
10. **Project root** = nearest ancestor with `package.json`. The CLI `chdir`s there because dependency-cruiser resolves paths against the cwd.
11. **jscpd scope** = JS/TS/JSX/TSX only, so Markdown/JSON duplication is not gated. A clone's fingerprint is the SHA-256 of the whitespace-normalised clone text (the lexicographically smaller of the two sides) plus the sorted file pair. jscpd's JSON report goes to a temp dir under `node_modules/.cache/code-standards/` (or the OS temp dir if there is no `node_modules`) and is deleted afterwards.
12. **Dependency versions**:
    - ESLint is pinned to `^9`, because `eslint-plugin-jsx-a11y` does not support ESLint 10.
    - TypeScript is `~6.0` (dev) with peer range `>=5 <6.1`, because typescript-eslint/sonarjs do not support TS 7.
13. **Repo-level ignores**:
    - `DESIGN.md` is formatted by Prettier like every other file (human answer Q4); it is no longer in `.prettierignore`.
    - `orchestrator/` and `.npm-cache/` are excluded from all tools.
    - `.npm-cache/` (repo-local npm cache, used so installs don't write to `~/.npm`) and `tests/.work/` (test scratch projects) are git-ignored.
14. **`"private": true`** is kept in `package.json` to prevent an accidental registry publish. Git-URL installs are unaffected.
15. **Prettier is run as `prettier --list-different .`**. This is the same read-only check as `--check`, but it prints only drifted paths on stdout, so config warnings on stderr cannot be mistaken for files. Exit 0 means no drift. If Prettier exits 1 without listing any file, `standards check` exits 2 rather than passing silently.

## Human answers (round 3)

- **Q1** `init` default package spec → keep `^0.1.0` (assumption 5, unchanged).
- **Q2** `max-lines-per-function` → keep 150 (assumption 2, unchanged).
- **Q3** Prettier preset → keep defaults (assumption 3, unchanged).
- **Q4** → `DESIGN.md` reformatted with `prettier --write` (table realigned, blank lines added; no wording changed) and removed from `.prettierignore`.

## Review findings (round 2)

`review-r02.json` had no findings; `verify-r02.txt` passed (60/60). Nothing to fix or reject.

## Review findings (round 1)

All five findings were fixed. None were rejected.

1. **knip CODEOWNERS `owners`**: fixed. `src/tools/knip.ts` now skips the non-issue row fields `file` and `owners`. Test: `tests/tools.test.ts`.
2. **Prettier warnings / exit status**: fixed. `src/tools/prettier.ts` now:
   - uses `--list-different` (see assumption 15)
   - returns `[]` when the exit status is 0
   - throws (exit 2) when the status is 1 but no files are listed

   Test: a deprecated-option warning passes, and real drift lists only the file.
3. **depcruise `outputType` / `tsConfig`**: fixed. `src/tools/depcruise.ts` now:
   - deletes `outputType` before calling `cruise()`
   - uses `options.tsConfig.fileName` if one is set, otherwise falls back to the root `tsconfig.json`

   Test: a config with `outputType: "err"` and `tsconfig.app.json`.
4. **jscpd field validation**: fixed. In `.jscpd.json`:
   - `minTokens` and `minLines` must be positive integers
   - `ignore` and `format` must be string arrays

   Anything else exits 2. Tests: `tests/errors.test.ts`.
5. **Test gaps**: fixed. New execution tests cover:
   - `no-cross-feature-internals`: only the cross-feature internal import is flagged; the entry import and the same-feature import are not
   - the Next preset (`@next/next/no-sync-scripts` fires)
   - custom `restrictedLiterals`

   Whitespace normalisation moved into `cloneFingerprint`, so the unit test now really checks it. The test also asserts that different content gives a different hash. Hashes are unchanged, so existing baselines still match.

Every new test was confirmed to fail against the round-1 `src/`.

## Latest test results

`npm run build && npm test` → exit 0 (round 3). **60 tests, 17 suites, 60 pass, 0 fail** (~41 s). `prettier --check .` passes with `DESIGN.md` included.

The suites cover:
- build output and exports
- clean fixture
- 1,600-line file warning
- dirty-fixture baseline (contents, sorting, stability)
- `report`
- exemptions
- regressions for each tool, including the clone line-shift pass
- ratchet tightening and re-introduction for each tool
- `--update` refusing to write when a regression is present
- `baseline --merge`
- `init` (detection, idempotency, no-overwrite with diff)
- exit-code-2 errors (including invalid `.jscpd.json` field types)
- tool edge cases (`tests/tools.test.ts`): knip CODEOWNERS, Prettier warnings, depcruise `outputType`/`tsConfig`, feature isolation, Next preset, `restrictedLiterals`
- self-check
