import type { Agent } from '@goodboy/types';
import { stoppedTextOf } from '../../../work/stoppedTextOf';
import type { WorkAnswerGap, WorkEntry } from '../../../work/workTypes';

type Params = {
  readonly entry: Pick<WorkEntry, 'answerGap' | 'isLive' | 'state' | 'rows'>;
  readonly leadPhrase: string | null;
  readonly lead: Pick<Agent, 'stoppedBy'>;
};

const GAP_TEXT = {
  below: 'Answered with the next request.',
  reading: 'Reading the answer.',
  failed: "The chat couldn't be read.",
  gone: 'This part of the chat is no longer kept.',
} as const satisfies Readonly<Record<WorkAnswerGap, string>>;

export const entryFallbackOf = ({ entry, leadPhrase, lead }: Params): string | null => {
  const { answerGap, isLive, state, rows } = entry;
  if (answerGap !== null) {
    return GAP_TEXT[answerGap];
  }
  if (isLive) {
    return rows.length === 0 && state === 'running' ? 'The Lead reads your request.' : leadPhrase;
  }
  if (state === 'stopped') {
    return stoppedTextOf({ by: lead.stoppedBy });
  }
  return 'The Lead wrote no answer.';
};
