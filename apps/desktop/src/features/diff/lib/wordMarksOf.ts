import type { DiffHunkLine, FileDiff } from '@goodboy/types';
import { pairDiffLines } from './diffLinePairs';
import { changedRanges, type CharRange } from './intraLineRange';

type Params = {
  readonly file: FileDiff;
};

export const wordMarksOf = ({ file }: Params): ReadonlyMap<DiffHunkLine, CharRange> => {
  const marks = new Map<DiffHunkLine, CharRange>();
  for (const hunk of file.hunks) {
    for (const pair of pairDiffLines({ lines: hunk.lines })) {
      if (pair.old?.kind !== 'del' || pair.new?.kind !== 'add') {
        continue;
      }
      const ranges = changedRanges(pair.old.text, pair.new.text);
      if (ranges === null) {
        continue;
      }
      marks.set(pair.old, ranges.old);
      marks.set(pair.new, ranges.new);
    }
  }
  return marks;
};
