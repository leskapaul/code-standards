# Agent and contributor standards

Tool-enforced rules (lint, size, duplication, architecture, dead code, formatting) run in
`npm run standards` and are part of verify. Do not edit `.standards/` or lint/format configs to
make the gate pass. The rules below are the judgment calls tools cannot check.

## Code

- Reuse before writing: search for an existing helper or component first; extend it rather than
  copy it, extracting the common part if necessary.
- One component per screen or section; data loading lives in hooks; no business logic in
  components.
- Route handlers are thin: parse → authorize → call domain → map result. Logic lives in `domain/`.
- Constants and IDs live in one constants module per area; no magic values.
- Never use demo or sample data as initial UI state; show loading and empty states.
- Delete code you replace. No commented-out code, no unused exports.
- Prefer small, named functions over comments explaining long ones.
- When a file you touch is in the baseline, leave it better (`standards check --update` records
  it).
- Tests: behaviour over implementation; one requirement tag per test where the project uses them.

## Project-specific

### Architecture map

<!-- Where things live, e.g. `src/domain/` (business rules), `src/infrastructure/` (DB, APIs), `src/app/` (routes/UI). -->

### Conventions

<!-- Naming, error handling, data fetching, state management patterns specific to this project. -->

### Commands

- `npm run standards` — quality gate (part of verify)
- `npm run lint` — ESLint
- `npm run format` — Prettier (write)
