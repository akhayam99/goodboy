import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { isAgentOfSession } from '../../companion/actions/targets';
import {
  openPermissionAsksOf,
  type OpenPermissionAsk,
} from '../../permissions/openPermissionAsksOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly toolUseId: string;
};

export type SessionAsk = {
  readonly agentId: AgentId;
  readonly ask: OpenPermissionAsk;
};

export const openAskOfSession = ({ state, sessionId, toolUseId }: Params): SessionAsk | null => {
  for (const [key, events] of Object.entries(state.transcripts)) {
    const agentId = brandId<AgentId>({ value: key });
    if (!isAgentOfSession({ store: state, sessionId, agentId })) {
      continue;
    }
    const ask = openPermissionAsksOf({
      events: events ?? [],
      turnState: state.agentTurnState[agentId],
    }).find((candidate) => candidate.toolUseId === toolUseId);
    if (ask !== undefined) {
      return { agentId, ask };
    }
  }
  return null;
};
