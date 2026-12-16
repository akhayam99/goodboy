import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { isAgentOfSession } from '../../companion/actions/targets';
import { openPermissionAsksOf } from '../../permissions/openPermissionAsksOf';
import type { SessionAsk } from './sessionAsk';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const sessionAsksOf = ({ state, sessionId }: Params): ReadonlyArray<SessionAsk> =>
  Object.entries(state.transcripts).flatMap(([key, events]) => {
    const agentId = brandId<AgentId>({ value: key });
    if (!isAgentOfSession({ store: state, sessionId, agentId })) {
      return [];
    }
    return openPermissionAsksOf({
      events: events ?? [],
      turnState: state.agentTurnState[agentId],
    }).map((ask) => ({ agentId, ask }));
  });
