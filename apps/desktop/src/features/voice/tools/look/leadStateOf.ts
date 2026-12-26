import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { leadWordOf, type LeadWord } from './leadWordOf';

type Params = {
  readonly views: ReadonlyArray<AutoTreeView>;
};

const RESTING: ReadonlySet<LeadWord> = new Set<LeadWord>([
  'idle, its last turn is done',
  'finished',
]);

export const leadStateOf = ({ views }: Params): LeadWord | null => {
  const words = [...views]
    .sort((left, right) => right.tree.updatedAt - left.tree.updatedAt)
    .map((view) => leadWordOf({ view }));
  return words.find((word) => !RESTING.has(word)) ?? words[0] ?? null;
};
