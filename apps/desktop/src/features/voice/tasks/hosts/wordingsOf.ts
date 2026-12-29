import type { TaskPhrase } from '../types';

type Params = {
  readonly phrases: ReadonlyArray<TaskPhrase>;
};

export const wordingsOf = ({ phrases }: Params): ReadonlyArray<string> =>
  phrases.length === 0
    ? ['']
    : [...new Set(phrases.flatMap(({ said, joined }) => [said.join(' '), joined]))];
