import { useCallback, useEffect, useState } from 'react';
import type { FileDiff } from '@goodboy/types';
import type { DiffReveal } from '../../components/DiffView/types';
import { hunkSpotOf, lineSpotOf } from '../../lib/findSpotOf';

const INITIAL_VISIBLE_LINES = 1000;
const VISIBLE_LINES_STEP = 2000;

type Params = {
  readonly file: FileDiff;
  readonly reveal: DiffReveal | null;
};

type SpotParams = {
  readonly file: FileDiff;
  readonly spot: string;
};

type VisibleLines = {
  readonly visibleLines: number;
  readonly totalLines: number;
  readonly nextStep: number;
  readonly showMore: () => void;
  readonly showAll: () => void;
};

const linesUpTo = ({ file, spot }: SpotParams): number => {
  let count = 0;
  for (const [hunkIndex, hunk] of file.hunks.entries()) {
    if (hunkSpotOf({ hunkIndex }) === spot) {
      return count + 1;
    }
    const at = hunk.lines.findIndex((line) => lineSpotOf({ line }) === spot);
    if (at !== -1) {
      return count + at + 1;
    }
    count += hunk.lines.length;
  }
  return 0;
};

export const useVisibleLines = ({ file, reveal }: Params): VisibleLines => {
  const [visibleLines, setVisibleLines] = useState(INITIAL_VISIBLE_LINES);
  const totalLines = file.hunks.reduce((sum, hunk) => sum + hunk.lines.length, 0);
  const spot = reveal?.spot ?? null;
  useEffect(() => {
    if (spot === null) {
      return;
    }
    const needed = linesUpTo({ file, spot });
    setVisibleLines((value) => Math.max(value, needed));
  }, [file, spot]);
  const showMore = useCallback(() => setVisibleLines((value) => value + VISIBLE_LINES_STEP), []);
  const showAll = useCallback(() => setVisibleLines(totalLines), [totalLines]);
  return {
    visibleLines,
    totalLines,
    nextStep: Math.min(VISIBLE_LINES_STEP, Math.max(0, totalLines - visibleLines)),
    showMore,
    showAll,
  };
};
