/** Knip preset: unused files, exports and dependencies (written verbatim into knip.json by `standards init`). */
export interface KnipPreset {
  $schema: string;
  ignore: string[];
  ignoreBinaries: string[];
  eslint: boolean;
  prettier: boolean;
  "dependency-cruiser": boolean;
}

const knipPreset: KnipPreset = {
  $schema: "https://unpkg.com/knip@6/schema.json",
  ignore: ["**/generated/**", "**/*.generated.*"],
  // Provided transitively by @paul/code-standards.
  ignoreBinaries: ["eslint", "prettier"],
  eslint: true,
  prettier: true,
  "dependency-cruiser": true,
};

export default knipPreset;
