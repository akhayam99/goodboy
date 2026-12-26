import { countNoun } from '../../shared/utils/countNoun';
import { namedListOf } from '../../shared/utils/namedListOf';

type Params = {
  readonly commits: ReadonlyArray<{ readonly author?: string }>;
};

export const onlineAheadLineOf = ({ commits }: Params): string => {
  const authors = commits.flatMap(({ author = '' }) => (author === '' ? [] : [author]));
  const names = [...new Set(authors)];
  const who = names.length === 0 ? 'Somebody' : namedListOf({ items: names });
  return `${who} pushed ${countNoun({ count: Math.max(commits.length, 1), one: 'commit' })} you don't have`;
};
