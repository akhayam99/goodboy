import type { SetFn } from '../../slice-types';
import type { SentToLead } from './state';
import { dropSentIfCurrent } from './writeSent';

type Params = Readonly<{
  set: SetFn;
  entry: SentToLead;
}>;

export const dropWithdrawn = ({ set, entry }: Params): void => {
  dropSentIfCurrent({ set, key: entry.key, messageId: entry.messageId });
  const handed = entry.handedMountIds ?? [];
  const { rootAgentId } = entry.target;
  if (handed.length === 0 || rootAgentId === null) {
    return;
  }
  set((state) => {
    const next = { ...state.historyRuns };
    let isChanged = false;
    for (const mountId of handed) {
      const run = next[mountId];
      if (run?.rebaseConflict?.autoAgentId !== rootAgentId) {
        continue;
      }
      next[mountId] = {
        ...run,
        rebaseConflict: { ...run.rebaseConflict, autoAgentId: null },
        updatedAt: Date.now(),
      };
      isChanged = true;
    }
    return isChanged ? { historyRuns: next } : {};
  });
};
