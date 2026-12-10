import { paneDropRegistry, type PaneSide } from '@goodboy/ui';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { sessionPlace, useAppStore } from '../../store';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import type { StageOutcome } from '../../store/slices/shellStage/types';
import { sessionTitle } from '../utils/sessionTitle';
import { focusStageSession } from './focusStageSession';

type Params = {
  readonly sessionId: SessionId;
  readonly side?: PaneSide;
  readonly anchorId?: SessionId;
};

type NoticeParams = {
  readonly workspaceId: WorkspaceId;
  readonly sentence: string;
};

const noticeOf = ({ workspaceId, sentence }: NoticeParams): void => {
  useAppStore.setState((state) => ({
    shellStageNotice: { ...state.shellStageNotice, [workspaceId]: sentence },
  }));
};

export const openSessionBeside = async ({
  sessionId,
  side = 'right',
  anchorId,
}: Params): Promise<StageOutcome> => {
  const state = useAppStore.getState();
  const workspaceId = state.currentWorkspaceId;
  const session = sessionById(state.sessions, sessionId);
  const anchor = anchorId ?? state.currentSessionId;
  if (workspaceId === null || session === undefined) {
    return { isDone: false, sentence: null };
  }
  if (anchor === null || anchor === sessionId) {
    state.navigate({ to: sessionPlace({ sessionId }) });
    return { isDone: true, sentence: null };
  }
  const room = paneDropRegistry.current()?.stage() ?? null;
  const outcome = await state.openBesideOnStage({
    workspaceId,
    anchorId: anchor,
    sessionId,
    side,
    title: sessionTitle({ session }),
    ...(room === null || room.width <= 0 || room.height <= 0
      ? {}
      : { room: { width: room.width, height: room.height } }),
  });
  if (outcome.isDone) {
    focusStageSession({ sessionId });
    return outcome;
  }
  if (outcome.sentence !== null) {
    noticeOf({ workspaceId, sentence: outcome.sentence });
  }
  return outcome;
};
