import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../index';
import { useAskerNoun } from '../useAskerNoun';

type Params = {
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

export const useAskerLine = ({ sessionId, agentId }: Params): string => {
  const noun = useAskerNoun({ sessionId, agentId });
  const project = useAppStore((state) => {
    if (sessionId === null) {
      return null;
    }
    const mountId = state.sessionPhaseRuns[sessionId]?.find((run) => run.id === agentId)?.mountId;
    const mounts = state.sessionProjectMounts[sessionId] ?? [];
    return mountId === undefined
      ? null
      : (mounts.find((mount) => mount.mountId === mountId)?.mountName ?? null);
  });
  const who = `The ${noun ?? 'agent'} asks`;
  return project === null ? who : `${who}, in ${project}`;
};
