import type { BrowserStep } from '@goodboy/types';

type Params = {
  readonly known: ReadonlyArray<BrowserStep>;
  readonly heard: ReadonlyArray<BrowserStep>;
};

export const mergedStepsOf = ({ known, heard }: Params): ReadonlyArray<BrowserStep> => {
  const knownIds = new Set(known.map((step) => step.stepId));
  const fresh = heard.filter((step) => !knownIds.has(step.stepId));
  if (fresh.length === 0) {
    return known;
  }
  return [...known, ...fresh].sort((first, second) => {
    const gap = first.startedAt - second.startedAt;
    return gap === 0 ? first.at - second.at : gap;
  });
};
