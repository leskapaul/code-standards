/**
 * A Prettier-stable TypeScript module with exactly `codeLines` non-blank, non-comment lines.
 * Every row differs, so jscpd finds no clones in it.
 */
export function tableModule(name: string, codeLines: number): string {
  const rows = Array.from(
    { length: codeLines - 2 },
    (_, i) => `  ${name}Key${i}: ${i},`,
  );
  return [
    `export const ${name}: Record<string, number> = {`,
    ...rows,
    "};",
    "",
  ].join("\n");
}
