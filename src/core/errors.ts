/** A tool, config, CLI usage or baseline error. Maps to exit code 2. */
export class StandardsError extends Error {
  override readonly name = "StandardsError";
}

export const EXIT = { ok: 0, regression: 1, error: 2 } as const;

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
