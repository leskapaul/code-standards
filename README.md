# @paul/code-standards

A reusable, local, ratcheting code-quality gate for TypeScript, React, Next.js, and Node.js projects.

Every change (by an AI agent or a human) must leave the codebase at least as clean as it found it. Existing debt is captured in `.standards/baseline.json` and can only shrink over time — no big-bang refactoring required.

See [DESIGN.md](./DESIGN.md) for the full design rationale and rollout plan.

## What it checks

| Concern         | Tool                                                                | Default gate                                                                                                 |
| --------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Bugs & smells   | ESLint + `eslint-plugin-sonarjs`                                    | Recommended set; `sonarjs/cognitive-complexity` ≤ 17 (error > 17)                                            |
| Type safety     | `typescript-eslint`                                                 | `recommended-type-checked` + `no-explicit-any`, `no-floating-promises`, `consistent-type-imports`            |
| React & Next.js | `eslint-plugin-react-hooks`, `jsx-a11y`, `@next/eslint-plugin-next` | Recommended; hooks rules as errors; Next core-web-vitals                                                     |
| File size       | ESLint `max-lines`                                                  | Warn > 1,500 / error > 2,000 non-blank, non-comment lines (tests, migrations, seeds, generated files exempt) |
| Function size   | ESLint `max-lines-per-function`                                     | Warn > 150 lines (informational only)                                                                        |
| Hard-coded IDs  | ESLint `no-restricted-syntax`                                       | Error on UUID literals outside `constants.ts`, `*.constants.ts`, and tests                                   |
| Duplication     | `jscpd`                                                             | Min 50 tokens / 8 lines; gates total % and content-hashed clone fingerprints                                 |
| Architecture    | `dependency-cruiser`                                                | No cycles; `domain/` cannot import `infrastructure/` or `app/`; no cross-feature internal imports            |
| Dead code       | `knip`                                                              | Unused files, exports, and dependencies                                                                      |
| Formatting      | Prettier                                                            | Read-only check (`prettier --list-different`); never baselined                                               |

Warnings are printed for visibility and do not fail the gate or enter the baseline. Only errors and formatting drift fail `standards check`.

## Adopting in a project

Requires **Node.js 24+** and **TypeScript 5.x–6.0.x**.

### 1. Install from GitHub (pinned to a tag)

```bash
npm install --save-dev "git+ssh://git@github.com:leskapaul/code-standards.git#v0.1.0"
```

Or add to `package.json`:

```json
{
  "devDependencies": {
    "@paul/code-standards": "git+ssh://git@github.com:leskapaul/code-standards.git#v0.1.0"
  }
}
```

### 2. Initialize configs, templates, and baseline

```bash
npx standards init --package-spec "git+ssh://git@github.com:leskapaul/code-standards.git#v0.1.0"
```

`standards init` is idempotent and non-destructive:

- Detects your stack (`TypeScript`, `React`, `Next.js`, `Node.js`) from `package.json`.
- Adds `lint`, `standards`, and `format` scripts (keeping any existing scripts intact).
- Writes thin starter configs (`eslint.config.mjs`, `.jscpd.json`, `.dependency-cruiser.cjs`, `knip.json`, `.prettierrc.mjs`) without overwriting customized files.
- Copies `AGENTS.md` and `CLAUDE.md` templates (printing a diff instead of overwriting if they already exist).
- Generates `.standards/baseline.json` (pass `--skip-baseline` to defer).

### 3. One-time formatting commit & verify gate

Prettier is not baselined, so format once on adoption:

```bash
npm run format
npm run standards
```

Add `npm run standards` to your CI or `dev-orchestrator` `verify_cmd`.

## CLI reference

```text
Usage: standards <command> [options]

Commands:
  init [--skip-baseline] [--package-spec <spec>]
                         Set up configs, scripts, AGENTS.md/CLAUDE.md and the baseline
  check [--update]       Gate against .standards/baseline.json (--update tightens it)
  baseline [--merge]     Write a fresh baseline (--merge: reconcile after a rule upgrade)
  report                 Print the debt summary and top hotspots

Exit codes:
  0  clean (no regressions or formatting drift)
  1  regression or formatting drift
  2  tool, config, malformed baseline, or CLI usage error
```

### How the ratchet works

- **`standards check`**: runs all tools and compares against `.standards/baseline.json` (branch-agnostic). Fails on any new error, grown error count, newly oversized or grown oversized file (> 2,000 lines), new clone or higher duplication %, new architecture violation, new unused item, or formatting drift.
- **`standards check --update`**: when there are no regressions, automatically rewrites `.standards/baseline.json` strictly downward for any metrics that improved. Never loosens the baseline.
- **`standards report`**: prints a debt breakdown per tool and the top hotspot files.

### Upgrading rules

When bumping `@paul/code-standards` to a newer tag with stricter rules:

1. Update the tag in `package.json` and run `npm install`.
2. Run `npx standards baseline --merge` to absorb newly detected pre-existing occurrences into `.standards/baseline.json` and prune resolved entries.
3. Run `npm run standards` to verify and commit the updated baseline.

## Shared preset exports

Consuming projects can compose or override any preset directly:

| Export                           | Usage                                                                                                                                  |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `@paul/code-standards/eslint`    | `createConfig({ tsconfigRootDir, react, next, node, ignores, restrictedLiterals, overrides })`, plus `baseTs`, `react`, `next`, `node` |
| `@paul/code-standards/depcruise` | `createDepcruiseConfig(overrides)`                                                                                                     |
| `@paul/code-standards/jscpd`     | Default jscpd config preset                                                                                                            |
| `@paul/code-standards/knip`      | Default knip config preset                                                                                                             |
| `@paul/code-standards/prettier`  | Default Prettier config                                                                                                                |

Example `eslint.config.mjs`:

```js
import { createConfig } from "@paul/code-standards/eslint";

export default createConfig({
  tsconfigRootDir: import.meta.dirname,
  next: true,
});
```

## Development

```bash
npm run build      # compile TypeScript to dist/ and typecheck tests
npm test           # run the full fixture-based test suite (node --test)
npm run standards  # dogfood check against this repo itself
npm run format     # format with Prettier
```

## License

Apache-2.0 — see [LICENSE](./LICENSE).
