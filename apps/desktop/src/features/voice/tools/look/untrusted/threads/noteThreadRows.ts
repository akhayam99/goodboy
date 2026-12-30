import type { HandleTable } from '@goodboy/core/voice';
import type { ResolvedValue } from '../../../../../commands/resolvedArgs';
import { phraseReadsOf } from '../phraseReadsOf';
import type { ThreadLine } from './threadLinesOf';

type Params = {
  readonly handles: HandleTable<ResolvedValue>;
  readonly threads: ReadonlyArray<ThreadLine>;
  readonly isNaming: boolean;
  readonly isWordMissing: boolean;
};

export const noteThreadRows = ({ handles, threads, isNaming, isWordMissing }: Params): void => {
  const reads = phraseReadsOf({ handles });
  const { threadLabels, naming } = reads;
  if (isNaming) {
    reads.listed = reads.listed.filter((handle) => !naming.has(handle));
    naming.clear();
  }
  const labelled = new Set<string>();
  threads.forEach(({ thread, from, when, channel, isNamingThem = false }) => {
    if (isNamingThem && !labelled.has(thread)) {
      threadLabels.set(thread, [from, when, channel].join(', '));
      labelled.add(thread);
      return;
    }
    if (!threadLabels.has(thread)) {
      threadLabels.set(thread, [from, channel].join(', '));
    }
  });
  if (!isWordMissing) {
    labelled.forEach((thread) => naming.add(thread));
  }
};
