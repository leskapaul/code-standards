/** Case-insensitive UUID pattern (as an esquery regex source). */
export const UUID_PATTERN =
  "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$";

export interface RestrictedLiteral {
  /** Regex source matched (case-insensitively) against string literals. Must not contain `/`. */
  pattern: string;
  message?: string;
}

interface RestrictedSyntax {
  selector: string;
  message: string;
}

const UUID_MESSAGE =
  "Hard-coded UUID. Move IDs to a constants module (constants.ts or *.constants.ts) and import them.";

function literalSelectors(
  pattern: string,
  message: string,
): RestrictedSyntax[] {
  return [
    { selector: `Literal[value=/${pattern}/i]`, message },
    {
      selector: `TemplateLiteral[expressions.length=0] > TemplateElement[value.cooked=/${pattern}/i]`,
      message,
    },
  ];
}

/** Builds `no-restricted-syntax` entries for UUIDs plus any project-defined literal patterns. */
export function restrictedLiteralSelectors(
  extra: readonly RestrictedLiteral[] = [],
): RestrictedSyntax[] {
  const project = extra.flatMap((entry) =>
    literalSelectors(
      entry.pattern,
      entry.message ??
        `Hard-coded value matching /${entry.pattern}/. Move it to a constants module.`,
    ),
  );
  return [...literalSelectors(UUID_PATTERN, UUID_MESSAGE), ...project];
}
