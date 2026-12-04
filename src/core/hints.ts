import type { Category } from "./metrics.ts";

const ESLINT_HINTS: [prefix: string, hint: string][] = [
  [
    "sonarjs/cognitive-complexity",
    "Split the function into smaller named functions; flatten nesting with early returns.",
  ],
  [
    "@typescript-eslint/no-explicit-any",
    "Use a precise type, or `unknown` plus narrowing.",
  ],
  [
    "@typescript-eslint/no-unsafe-",
    "Type the value precisely instead of letting `any` flow through.",
  ],
  [
    "@typescript-eslint/no-floating-promises",
    "Await or return the promise, or prefix with `void` if fire-and-forget is intended.",
  ],
  [
    "no-restricted-syntax",
    "Move the hard-coded ID/value into constants.ts (or *.constants.ts) and import it.",
  ],
  [
    "react-hooks/",
    "Call hooks unconditionally at the top level of a component or custom hook.",
  ],
  [
    "jsx-a11y/",
    "Fix the accessibility issue (labels, roles, keyboard handlers).",
  ],
  [
    "fatal-parse-error",
    "Fix the syntax error, or make sure the file is included by tsconfig.json.",
  ],
];

const CATEGORY_HINTS: Record<Category, string> = {
  eslint: "Fix the reported lines (run `npx eslint <file>` for details).",
  oversizedFiles:
    "Split the file by responsibility; oversized files may only shrink.",
  jscpd:
    "Extract the duplicated code into a shared function/module and reuse it.",
  depcruise:
    "Restructure the import (see rule name); extract shared code or invert the dependency.",
  knip: "Delete the unused export/file/dependency, or use it.",
};

export function hintFor(category: Category, subject: string): string {
  if (category === "eslint") {
    const match = ESLINT_HINTS.find(([prefix]) => subject.startsWith(prefix));
    if (match) return match[1];
  }
  return CATEGORY_HINTS[category];
}

export const CATEGORY_LABELS: Record<Category, string> = {
  eslint: "eslint",
  oversizedFiles: "file-size",
  jscpd: "jscpd",
  depcruise: "depcruise",
  knip: "knip",
};
