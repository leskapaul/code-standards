import { existsSync } from "node:fs";
import path from "node:path";

export interface PackageJson {
  name?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  [key: string]: unknown;
}

export interface Stack {
  typescript: boolean;
  react: boolean;
  next: boolean;
  node: boolean;
}

export function detectStack(root: string, pkg: PackageJson): Stack {
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const has = (name: string): boolean => name in deps;
  const next = has("next");
  const react = next || has("react");
  return {
    typescript:
      has("typescript") || existsSync(path.join(root, "tsconfig.json")),
    react,
    next,
    node: has("@types/node") || !react,
  };
}

export function describeStack(stack: Stack): string {
  const parts = Object.entries(stack)
    .filter(([, enabled]) => enabled)
    .map(([name]) => name);
  return parts.length > 0 ? parts.join(", ") : "plain JavaScript";
}
