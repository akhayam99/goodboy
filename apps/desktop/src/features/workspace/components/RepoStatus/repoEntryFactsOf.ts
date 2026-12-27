import type { BaseDivergence } from '@goodboy/types';

type Entry = {
  readonly report: BaseDivergence | undefined;
};

type Params = {
  readonly entries: ReadonlyArray<Entry>;
};

export type RepoEntryFacts = {
  readonly behindCount: number;
  readonly name: string;
};

export const repoEntryFactsOf = ({ entries }: Params): RepoEntryFacts => {
  const behindCount = entries.filter(
    ({ report }) => report?.state === 'behind' || report?.state === 'diverged',
  ).length;
  return {
    behindCount,
    name: behindCount === 1 ? '1 project is behind' : `${behindCount} projects are behind`,
  };
};
