import type { SessionId, SessionStageInfo } from '@goodboy/types';
import { agentNounOf } from '../../../features/session/agentNounOf';
import { viewedAgentIdOf, type ViewedState } from '../../../shared/utils/viewedAgentIdOf';
import type { AppState } from '../../types';
import { unreadAgentsOf } from '../agents/unreadAgentsOf';

type SessionUnreadState = Pick<AppState, 'sessionPhaseRuns'> &
  Partial<Pick<AppState, 'agentKindOverride'>> &
  ViewedState;

type Params = {
  readonly state: SessionUnreadState;
  readonly sessionId: SessionId;
};

type SessionUnread = Pick<SessionStageInfo, 'unreadCount' | 'unreadFrom'>;

export const sessionUnreadOf = ({ state, sessionId }: Params): SessionUnread | null => {
  const unread = unreadAgentsOf({
    agents: state.sessionPhaseRuns[sessionId],
    viewedAgentId: viewedAgentIdOf({ state, sessionId }),
  });
  const [newest] = unread;
  return newest === undefined
    ? null
    : { unreadCount: unread.length, unreadFrom: agentNounOf({ state, agent: newest }) };
};
