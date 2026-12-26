import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../index';
import { runPlaceOf } from './runPlaceOf';

type Params = {
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

export const useRunPlace = ({ sessionId, agentId }: Params): string | null =>
  useAppStore((state) => runPlaceOf({ state, sessionId, agentId }));
