import { useMemo } from 'react';
import type { DiffHunk, FileDiff } from '@goodboy/types';
import type { useFileSides } from '../useFileSides';

type Params = {
  readonly file: FileDiff;
  readonly gaps: ReturnType<typeof useFileSides>['gaps'];
};

export const useTokenHunks = ({ file, gaps }: Params): ReadonlyArray<DiffHunk> =>
  useMemo(() => {
    if (gaps.length === 0) {
      return file.hunks;
    }
    return gaps.flatMap((gap) => {
      const contextHunk = {
        header: '',
        oldStart: gap.oldStart,
        newStart: gap.newStart,
        oldLines: 0,
        newLines: 0,
        lines: [...gap.before, ...gap.after],
      };
      const hunk = file.hunks[gap.index];
      return hunk === undefined ? [contextHunk] : [contextHunk, hunk];
    });
  }, [file.hunks, gaps]);
