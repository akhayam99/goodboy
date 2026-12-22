import type { AgentId, MountId, SessionEventId, SessionId } from '@goodboy/types';
import { selectRebaseStop } from '../history/selectRebaseStop';
import type { HistoryRun } from '../history/types';
import type { RebaseAutoBranch } from './rebaseAutoGoal';
import type { SetFn } from './types';

export type Asked = {
  readonly mountId: MountId;
  readonly run: HistoryRun;
  readonly eventId: SessionEventId | null;
  readonly branch: RebaseAutoBranch;
};

type Params = {
  readonly set: SetFn;
  readonly sessionId: SessionId;
  readonly asked: ReadonlyArray<Asked>;
  readonly agentId: AgentId;
};

export const markHanded = ({ set, sessionId, asked, agentId }: Params): void => {
  set((state) => {
    const next = { ...state.historyRuns };
    let isChanged = false;
    for (const { mountId, run, eventId, branch } of asked) {
      const current = next[mountId];
      const isStillOpen =
        eventId !== null &&
        current === undefined &&
        selectRebaseStop({ state, sessionId, mountId })?.eventId === eventId;
      const base = isStillOpen ? run : current;
      if (base !== run || base.rebaseConflict === undefined) {
        continue;
      }
      next[mountId] = {
        ...base,
        rebaseConflict: {
          ...base.rebaseConflict,
          ontoRef: branch.ontoRef,
          head: branch.head,
          autoAgentId: agentId,
        },
        updatedAt: Date.now(),
      };
      isChanged = true;
    }
    return isChanged ? { historyRuns: next } : {};
  });
};
