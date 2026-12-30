import type { HandleTable } from '@goodboy/core/voice';
import type { ResolvedValue } from '../../../../../commands/resolvedArgs';
import { phraseReadsOf } from '../phraseReadsOf';
import type { ThreadLine } from './threadLinesOf';

type Params = {
  readonly handles: HandleTable<ResolvedValue>;
  readonly threads: ReadonlyArray<ThreadLine>;
};

export const noteThreadRows = ({ handles, threads }: Params): void => {
  const { threadLabels, naming } = phraseReadsOf({ handles });
  threads.forEach(({ thread, from, when, channel, isNamingThem = false }) => {
    if (isNamingThem && !naming.has(thread)) {
      threadLabels.set(thread, [from, when, channel].join(', '));
      naming.add(thread);
      return;
    }
    if (!threadLabels.has(thread)) {
      threadLabels.set(thread, [from, channel].join(', '));
    }
  });
};
