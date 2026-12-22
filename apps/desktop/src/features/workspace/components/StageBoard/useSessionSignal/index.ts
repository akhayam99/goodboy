import type { Session } from '@goodboy/types';
import { gitlabSessionOf } from '../../../../../store/slices/mount-request/requestOf';
import {
  useAppStore,
  useSessionPrFetchState,
  useSessionRequestHost,
  useSessionStageInfo,
} from '../../../../../store';
import { cachedSessionRunStatesOf } from '../../../../../store/runtime/live-work/cachedSessionRunStatesOf';
import { getLinkedRequest } from '../StageBoardCard/getLinkedRequest';
import { boardSignalOf, type BoardSignal } from '../boardSignalOf';

type Params = {
  readonly session: Session;
  readonly isArchived: boolean;
};

export const useSessionSignal = ({ session, isArchived }: Params): BoardSignal => {
  const id = session.id;
  const info = useSessionStageInfo(session);
  const pullRequest = useAppStore((s) => s.sessionGithub[id]?.pr ?? null);
  const mergeRequest = useAppStore((s) => gitlabSessionOf({ state: s, sessionId: id })?.mr ?? null);
  const prFetchState = useSessionPrFetchState(id);
  const requestHost = useSessionRequestHost({ sessionId: id });
  const isRunning = info.isRunning === true;
  const runningCount = useAppStore((s) =>
    isRunning
      ? cachedSessionRunStatesOf({ state: s, sessionId: id }).filter(
          (entry) => entry.run === 'running',
        ).length
      : 0,
  );
  return boardSignalOf({
    info,
    request: getLinkedRequest({ pullRequest, mergeRequest }),
    prFetchState,
    requestHost,
    runningCount,
    isArchived,
  });
};
