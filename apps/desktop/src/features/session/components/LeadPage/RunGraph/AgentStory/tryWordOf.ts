import type { AutoOutcome } from '@goodboy/db';

type Params = {
  readonly outcome: AutoOutcome | null;
};

const WORD: Readonly<Record<AutoOutcome, string>> = {
  completed: 'Done',
  failed: 'Failed',
  blocked: 'Blocked',
  stopped: 'Stopped',
  timed_out: 'Timed out',
};

export const tryWordOf = ({ outcome }: Params): string =>
  outcome === null ? 'Running' : WORD[outcome];
