import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../index';
import { runSpotOf } from './runSpotOf';

type Params = {
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

export const useRunPlace = ({ sessionId, agentId }: Params): string | null =>
  useAppStore((state) => runSpotOf({ state, sessionId, agentId })?.place ?? null);
