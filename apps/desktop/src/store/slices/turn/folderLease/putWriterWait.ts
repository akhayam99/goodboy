import type { AgentId } from '@goodboy/types';
import { nowIso } from '../../project-mounts/nowIso';
import type { WriterWait } from '../state';
import type { SetFn } from '../types';

type Params = Readonly<{
  set: SetFn;
  agentId: AgentId;
  wait: Omit<WriterWait, 'since'> | null;
}>;

export const putWriterWait = ({ set, agentId, wait }: Params): void => {
  set((state) => {
    const rest = Object.fromEntries(
      Object.entries(state.agentWriterWait).filter(([id]) => id !== agentId),
    );
    if (wait === null) {
      return { agentWriterWait: rest };
    }
    const since = state.agentWriterWait[agentId]?.since ?? nowIso({});
    return { agentWriterWait: { ...rest, [agentId]: { ...wait, since } } };
  });
};
