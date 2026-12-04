import { IGNORED_DIRS } from "../shared.ts";

interface PathCondition {
  path?: string;
  pathNot?: string | string[];
  circular?: boolean;
}

export interface DepcruiseRule {
  name: string;
  severity: "error" | "warn" | "info" | "ignore";
  comment?: string;
  from: PathCondition;
  to: PathCondition;
}

export interface DepcruiseConfig {
  forbidden: DepcruiseRule[];
  options: Record<string, unknown>;
}

const NOT_EXTERNAL = "(^|/)node_modules/";

/** Architecture rules: no cycles, layered domain, feature isolation. */
export const depcruiseRules: DepcruiseRule[] = [
  {
    name: "no-circular",
    severity: "error",
    comment:
      "Circular dependency. Extract the shared part into a module both sides import.",
    from: {},
    to: { circular: true },
  },
  {
    name: "domain-not-to-infrastructure-or-app",
    severity: "error",
    comment:
      "domain/ must not import infrastructure/ or app/. Invert the dependency (pass it in).",
    from: { path: "(^|/)domain/" },
    to: { path: "(^|/)(infrastructure|app)/", pathNot: NOT_EXTERNAL },
  },
  {
    name: "no-cross-feature-internals",
    severity: "error",
    comment:
      "Import another feature only through its entry (features/<name>/index.*).",
    from: { path: "(^|/)features/([^/]+)/" },
    to: {
      path: "(^|/)features/[^/]+/",
      pathNot: [
        NOT_EXTERNAL,
        "(^|/)features/$2/",
        "(^|/)features/[^/]+/index\\.[cm]?[jt]sx?$",
      ],
    },
  },
];

export interface DepcruiseOverrides {
  forbidden?: DepcruiseRule[];
  options?: Record<string, unknown>;
}

export function createDepcruiseConfig(
  overrides: DepcruiseOverrides = {},
): DepcruiseConfig {
  return {
    forbidden: [...depcruiseRules, ...(overrides.forbidden ?? [])],
    options: {
      doNotFollow: { path: NOT_EXTERNAL },
      exclude: {
        path: `(^|/)(${IGNORED_DIRS.map((d) => d.replace(".", "\\.")).join("|")})/`,
      },
      tsPreCompilationDeps: true,
      ...overrides.options,
    },
  };
}

export default createDepcruiseConfig();
