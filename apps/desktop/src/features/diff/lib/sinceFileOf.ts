import { parseUnifiedDiff } from '@goodboy/core/github';
import type { FileDiff } from '@goodboy/types';

type Params = {
  readonly file: FileDiff;
  readonly patch: string;
};

export const sinceFileOf = ({ file, patch }: Params): FileDiff | null => {
  const [since] = parseUnifiedDiff(patch);
  if (since === undefined || since.hunks.length === 0) {
    return null;
  }
  return {
    ...file,
    hunks: since.hunks.map((hunk) => ({
      ...hunk,
      lines: hunk.lines.map((line) => ({ ...line, oldLine: null })),
    })),
  };
};
