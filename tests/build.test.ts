import assert from "node:assert/strict";
import { accessSync, constants, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { CLI, REPO_ROOT, runCli } from "./helpers/project.ts";

describe("build output", () => {
  it("compiles the CLI to an executable dist/cli/index.js with a shebang", () => {
    assert.ok(existsSync(CLI), "dist/cli/index.js exists");
    accessSync(CLI, constants.X_OK);
    assert.match(readFileSync(CLI, "utf8"), /^#!\/usr\/bin\/env node\n/);
  });

  it("emits every subpath export declared in package.json", () => {
    const manifest = JSON.parse(
      readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"),
    ) as {
      exports: Record<string, string | { default: string; types: string }>;
    };
    for (const [subpath, target] of Object.entries(manifest.exports)) {
      if (typeof target === "string") continue;
      assert.ok(existsSync(path.join(REPO_ROOT, target.default)), subpath);
      assert.ok(existsSync(path.join(REPO_ROOT, target.types)), subpath);
    }
  });

  it("resolves the presets through the package's subpath exports", async () => {
    const eslint = await import("@paul/code-standards/eslint");
    for (const preset of [
      eslint.baseTs,
      eslint.react,
      eslint.next,
      eslint.node,
    ]) {
      assert.ok(Array.isArray(preset()) && preset().length > 0);
    }
    const config = eslint.createConfig({ react: true, next: true, node: true });
    assert.ok(config.some((entry) => entry.plugins?.["react-hooks"]));
    assert.ok(config.some((entry) => entry.plugins?.["@next/next"]));

    const jscpd = (await import("@paul/code-standards/jscpd")).default;
    assert.equal(jscpd.minTokens, 50);
    assert.equal(jscpd.minLines, 8);
    const depcruise = (await import("@paul/code-standards/depcruise")).default;
    assert.deepEqual(
      depcruise.forbidden.map((rule) => rule.name),
      [
        "no-circular",
        "domain-not-to-infrastructure-or-app",
        "no-cross-feature-internals",
      ],
    );
    const knip = (await import("@paul/code-standards/knip")).default;
    assert.ok(knip.ignore.includes("**/generated/**"));
    const prettier = (await import("@paul/code-standards/prettier")).default;
    assert.equal(typeof prettier, "object");
  });

  it("prints usage and version", () => {
    const help = runCli(REPO_ROOT, ["--help"]);
    assert.equal(help.status, 0);
    assert.match(help.stdout, /Usage: standards <command>/);
    const version = runCli(REPO_ROOT, ["--version"]);
    assert.equal(version.status, 0);
    assert.equal(version.stdout.trim(), "0.1.0");
  });
});
