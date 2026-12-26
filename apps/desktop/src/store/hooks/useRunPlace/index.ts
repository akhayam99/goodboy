import { useShallow } from 'zustand/react/shallow';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../index';
import { runSpotOf, type RunSpot } from './runSpotOf';

type Params = {
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

const NOWHERE: RunSpot | null = null;

export const useRunPlace = ({ sessionId, agentId }: Params): RunSpot | null =>
  useAppStore(useShallow((state) => runSpotOf({ state, sessionId, agentId }) ?? NOWHERE));
