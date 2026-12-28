import type { BaseDivergence, Project } from '@goodboy/types';
import type { RepoPull } from '../../../../store/slices/repo-divergence/state';
import { isRepoBehind } from './isRepoBehind';

type Entry = {
  readonly project: Pick<Project, 'name'>;
  readonly report: BaseDivergence | undefined;
  readonly pull: RepoPull | undefined;
};

type Params = {
  readonly entries: ReadonlyArray<Entry>;
};

export type RepoEntryFacts = {
  readonly behindCount: number;
  readonly name: string;
  readonly sentence: string;
};

const NAMED_MAX = 3;

export const repoEntryFactsOf = ({ entries }: Params): RepoEntryFacts => {
  const behind = entries.filter(isRepoBehind);
  const behindCount = behind.length;
  const name = behindCount === 1 ? '1 repository behind' : `${behindCount} repositories behind`;
  const named = behind
    .slice(0, NAMED_MAX)
    .map(({ project }) => project.name)
    .join(', ');
  const rest = behindCount > NAMED_MAX ? ` and ${behindCount - NAMED_MAX} more` : '';
  return { behindCount, name, sentence: `${name}: ${named}${rest}` };
};
