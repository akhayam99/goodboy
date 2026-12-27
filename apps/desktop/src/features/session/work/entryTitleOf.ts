import type { WorkEntry } from './workTypes';

type Params = {
  readonly entry: Pick<WorkEntry, 'request'>;
};

const NO_WORDS = 'Request without a message';

export const entryTitleOf = ({ entry }: Params): string => entry.request ?? NO_WORDS;
