import type { AgentId, SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store';
import { announceAgentTurn } from '../../../slices/permissions/announceAgentTurn';
import { turnEventsSaved } from '../../../slices/transcripts/queue';
import { waitTurnSettled } from '../../../slices/turn/turnSettled';

type Params = {
  readonly getState: () => Pick<AppStore, 'refreshAgentAsks'>;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

export const refreshClosedAsks = ({ getState, sessionId, agentId }: Params): void => {
  announceAgentTurn({ sessionId, agentId });
  Promise.all([turnEventsSaved(), waitTurnSettled({ agentId })])
    .then(() => getState().refreshAgentAsks({ sessionId, agentId }))
    .catch((error: unknown) => console.warn('reading the closed asks of an agent failed', error));
};
