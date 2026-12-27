import type { AgentStoppedBy } from '@goodboy/types';
import { withFullStopOf } from '../../auto/chat/withFullStopOf';
import { stoppedPhraseOf } from '../../live-state/stoppedPhraseOf';

type Params = {
  readonly by: AgentStoppedBy | null | undefined;
};

export const stoppedTextOf = ({ by }: Params): string => {
  if (by == null) {
    return 'It was stopped.';
  }
  return by === 'you'
    ? 'You stopped it.'
    : withFullStopOf({ text: stoppedPhraseOf({ by, isLong: true }) });
};
