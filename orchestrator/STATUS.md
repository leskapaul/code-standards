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
| Fixtures (clean, dirty) and test suite (`node --test`) | done | `tests/`; 54 tests |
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
    - `DESIGN.md` is in `.prettierignore` so the human-authored design doc is not reformatted.
    - `orchestrator/` and `.npm-cache/` are excluded from all tools.
    - `.npm-cache/` (repo-local npm cache, used so installs don't write to `~/.npm`) and `tests/.work/` (test scratch projects) are git-ignored.
14. **`"private": true`** is kept in `package.json` to prevent an accidental registry publish. Git-URL installs are unaffected.

## Latest test results

`npm run build && npm test` → exit 0. **54 tests, 16 suites, 54 pass, 0 fail** (~41 s).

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
- exit-code-2 errors
- self-check
