import { brandId, type AgentId } from '@goodboy/types';
import type { PrepareParams } from '../voiceCommand';
import { agentSessionOf } from './agentSessionOf';

export const loadBlockedTranscripts = async ({ env }: PrepareParams): Promise<void> => {
  const state = env.getState();
  const missing = Object.entries(state.agentTurnState)
    .filter(([key, turn]) => turn?.kind === 'blocked' && state.transcripts[key] === undefined)
    .map(([key]) => brandId<AgentId>({ value: key }));
  for (const agentId of missing) {
    const sessionId = agentSessionOf({ state: env.getState(), agentId });
    if (sessionId !== null) {
      await env.getState().loadAgentTranscript(sessionId, agentId, { isSelecting: false });
    }
  }
};
