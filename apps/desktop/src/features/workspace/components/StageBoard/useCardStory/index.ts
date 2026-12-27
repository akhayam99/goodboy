import type { ProviderId, Session, SessionStageInfo } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { useFleetPhrase } from '../../../hooks/useFleetPhrase';
import { cardLineOf, type CardLine } from '../cardLineOf';
import { cardNowOf } from '../cardNowOf';
import type { CardRequests } from '../cardRequestsOf';
import { projectLineOf } from '../projectLineOf';
import { useAttentionAction } from '../StageBoardCard/useAttentionAction';
import { useDynamicActions } from '../StageBoardCard/useDynamicActions';
import { useCardRequests } from '../useCardRequests';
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
  const requests = useCardRequests({ sessionId, info });
  const mounts = useAppStore((state) => state.sessionProjectMounts?.[sessionId] ?? EMPTY_ARRAY);
  const phrase = useFleetPhrase({ sessionId });
  const { role, providers } = useCardWorkers({ sessionId, isShown: !isArchived });
  const attention = useAttentionAction({ session, info });
  const actions = useDynamicActions(session, nav);
  return {
    projects: projectLineOf({ mounts }),
    requests,
    line: isArchived
      ? null
      : cardLineOf({ now: cardNowOf({ info, phrase, isArchived, role }), attention, actions }),
    providers,
  };
};
