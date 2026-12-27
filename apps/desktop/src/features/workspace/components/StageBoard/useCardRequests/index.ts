import type { SessionId, SessionStageInfo } from '@goodboy/types';
import { gitlabSessionOf } from '../../../../../store/slices/mount-request/requestOf';
import { useAppStore, useSessionRequestHost } from '../../../../../store';
import { cardRequestsOf, type CardRequests } from '../cardRequestsOf';
import { getLinkedRequest } from '../StageBoardCard/getLinkedRequest';

type Params = {
  readonly sessionId: SessionId;
  readonly info: SessionStageInfo;
};

export const useCardRequests = ({ sessionId, info }: Params): CardRequests | null => {
  const pullRequest = useAppStore((state) => state.sessionGithub[sessionId]?.pr ?? null);
  const mergeRequest = useAppStore((state) => gitlabSessionOf({ state, sessionId })?.mr ?? null);
  const host = useSessionRequestHost({ sessionId });
  return cardRequestsOf({ info, request: getLinkedRequest({ pullRequest, mergeRequest }), host });
};
