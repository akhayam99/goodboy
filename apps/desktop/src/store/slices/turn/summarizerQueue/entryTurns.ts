import type { SummarizerQueueEntry } from '../turnHelpers';

type Params = {
  readonly entries: ReadonlyArray<SummarizerQueueEntry>;
};

export const entryTurns = ({ entries }: Params): number =>
  entries
    .filter((entry) => entry.mode !== 'consolidate')
    .reduce((total, entry) => total + (entry.turnCount ?? 1), 0);
