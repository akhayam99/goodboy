import { paneLeavesOf, type PaneDropRequest } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import { sessionPlace, useAppStore } from '../../../../store';
import { openSessionBeside } from '../../../../shared/navigation/openSessionBeside';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import { focusStageSession } from '../../../../shared/navigation/focusStageSession';

type Params = {
  readonly request: PaneDropRequest;
};

export const dropOnStage = async ({ request }: Params): Promise<void> => {
  const state = useAppStore.getState();
  const { zone } = request;
  const sessionId = brandId<SessionId>({ value: request.id });
  const workspaceId = state.currentWorkspaceId;
  const anchorId = zone.kind === 'swap' ? zone.targetId : zone.anchorId;
  if (workspaceId === null || anchorId === '' || state.currentSessionId === null) {
    state.navigate({ to: sessionPlace({ sessionId }) });
    return;
  }
  if (zone.kind === 'edge') {
    await openSessionBeside({
      sessionId,
      side: zone.side,
      anchorId: brandId<SessionId>({ value: zone.anchorId }),
    });
    return;
  }
  if (zone.kind === 'center') {
    return;
  }
  const tree = state.shellStage[workspaceId] ?? null;
  const isOnStage = tree !== null && paneLeavesOf({ tree }).some((leaf) => leaf.id === request.id);
  const target = brandId<SessionId>({ value: zone.targetId });
  const session = sessionById(state.sessions, sessionId);
  const title = sessionTitle({ session });
  if (isOnStage) {
    await state.swapOnStage({ workspaceId, first: target, second: sessionId, title });
    focusStageSession({ sessionId });
    return;
  }
  if (tree === null) {
    state.navigate({ to: sessionPlace({ sessionId }) });
    return;
  }
  const outcome = await state.showSessionOnStage({ workspaceId, targetId: target, sessionId });
  if (outcome.isDone) {
    focusStageSession({ sessionId });
  }
};
