import type { AgentId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { agentStepPhraseOf } from '../../../../live-state/itemWork/agentStepPhraseOf';

type Params = {
  readonly agentId: AgentId;
  readonly isRunning: boolean;
};

export const useAgentLiveLine = ({ agentId, isRunning }: Params): string | null =>
  useAppStore((store) => {
    if (!isRunning) {
      return null;
    }
    const transcript = store.transcripts[agentId];
    return transcript === undefined ? null : agentStepPhraseOf({ transcript });
  });
