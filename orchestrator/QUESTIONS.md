# Questions

The orchestrator adds items here that it judged ambiguous. Write your answer under **Answer:** (leave the header alone). Answered questions are applied on the next fix pass.

## Q1 [applied] (round 1, implement)
When `standards init` adds @paul/code-standards to a project's devDependencies (only if it is missing), what spec should it write? Options: (a) `^0.1.0` (current default; it's a placeholder because the package isn't on a registry), (b) a fixed git URL such as `git+ssh://git@github.com/<owner>/code-standards.git#v0.1.0` (tell me the URL), (c) require an explicit `--package-spec`. The normal flow installs the package before running init, so this only matters when it is missing. `--package-spec <spec>` already overrides the default.

**Answer:**
Option a

## Q2 [applied] (round 1, implement)
Function-size threshold: the spec says `max-lines-per-function` is warn-only but gives no number. I chose 150 code lines (blank lines and comments skipped). Keep 150, or prefer e.g. 80 or 100?

**Answer:**
Keep 150

## Q3 [applied] (round 1, implement)
Prettier preset: I used Prettier's defaults, stated explicitly (80 columns, double quotes, trailing commas 'all'). Keep the defaults, or prefer a house style such as printWidth 100 and singleQuote true? Changing it later means one reformat commit per adopting project.

**Answer:**
Keep defaults.

## Q4 [applied] (round 1, implement)
DESIGN.md is excluded from Prettier (.prettierignore) so the human-authored design doc isn't reformatted; Prettier would only realign the table and add blank lines. Should I format DESIGN.md and drop the exclusion instead?

**Answer:**
Format design.md and remove the exclusion
