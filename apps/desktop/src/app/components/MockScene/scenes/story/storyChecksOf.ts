import type { PrCheckRun } from '@goodboy/types';

type Params = {
  readonly passed: number;
};

const NAMES = ['build', 'types', 'lint', 'unit tests', 'contract tests'] as const;

export const STORY_CHECK_COUNT = NAMES.length;

export const storyChecksOf = ({ passed }: Params): ReadonlyArray<PrCheckRun> =>
  NAMES.map((name, index) => ({
    name,
    conclusion: index < passed ? 'success' : 'pending',
    durationMs: index < passed ? 60_000 : null,
    detailsUrl: null,
  }));
