import { IGNORED_DIRS } from "../shared.ts";

export interface JscpdConfig {
  minTokens: number;
  minLines: number;
  ignore: string[];
  format?: string[];
}

/** Duplication preset: min 50 tokens / 8 lines. */
const jscpdPreset: JscpdConfig = {
  minTokens: 50,
  minLines: 8,
  ignore: IGNORED_DIRS.map((dir) => `**/${dir}/**`),
};

export default jscpdPreset;
