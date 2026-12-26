import type { ProviderId, Session, SessionStageInfo } from '@goodboy/types';
import { gitlabSessionOf } from '../../../../../store/slices/mount-request/requestOf';
import { EMPTY_ARRAY, useAppStore, useSessionRequestHost } from '../../../../../store';
import { useFleetPhrase } from '../../../hooks/useFleetPhrase';
import { cardLineOf, type CardLine } from '../cardLineOf';
import { cardNowOf } from '../cardNowOf';
import { cardRequestsOf, type CardRequests } from '../cardRequestsOf';
import { projectLineOf } from '../projectLineOf';
import { getLinkedRequest } from '../StageBoardCard/getLinkedRequest';
import { useAttentionAction } from '../StageBoardCard/useAttentionAction';
import { useDynamicActions } from '../StageBoardCard/useDynamicActions';
import { useCardWorkers } from '../useCardWorkers';
import type { BoardNavigation } from '../useBoardNavigation';

type Params = {
  readonly session: Session;
  readonly info: SessionStageInfo;
  readonly isArchived: boolean;
  readonly nav: BoardNavigation;
};

export type CardStory = Readonly<{
  projects: string;
  requests: CardRequests | null;
  line: CardLine | null;
  providers: ReadonlyArray<ProviderId>;
}>;

export const useCardStory = ({ session, info, isArchived, nav }: Params): CardStory => {
  const sessionId = session.id;
  const pullRequest = useAppStore((state) => state.sessionGithub[sessionId]?.pr ?? null);
  const mergeRequest = useAppStore((state) => gitlabSessionOf({ state, sessionId })?.mr ?? null);
  const host = useSessionRequestHost({ sessionId });
  const mounts = useAppStore((state) => state.sessionProjectMounts?.[sessionId] ?? EMPTY_ARRAY);
  const phrase = useFleetPhrase({ sessionId });
  const { role, providers } = useCardWorkers({ sessionId, isShown: !isArchived });
  const attention = useAttentionAction({ session, info });
  const actions = useDynamicActions(session, nav);
  return {
    projects: projectLineOf({ mounts }),
    requests: cardRequestsOf({
      info,
      request: getLinkedRequest({ pullRequest, mergeRequest }),
      host,
    }),
    line: isArchived
      ? null
      : cardLineOf({ now: cardNowOf({ info, phrase, isArchived, role }), attention, actions }),
    providers,
  };
};
