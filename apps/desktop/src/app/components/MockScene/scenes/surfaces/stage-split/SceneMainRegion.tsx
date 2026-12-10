import { useAppStore, useCurrentSession } from '../../../../../../store';
import { selectIsSessionDraftShown } from '../../../../../../store/slices/sessionDraft/selectIsSessionDraftShown';
import { useKeepAliveSessions } from '../../../../../hooks/useKeepAliveSessions';
import { MainRegion } from '../../../../MainRegion';

export const SceneMainRegion = () => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const currentSession = useCurrentSession();
  const isDraftShown = useAppStore((state) => selectIsSessionDraftShown({ state }));
  const keepAlive = useKeepAliveSessions({
    workspaceId,
    currentSessionId: currentSession?.id ?? null,
  });
  if (workspaceId === null) {
    return null;
  }
  return (
    <MainRegion
      workspaceId={workspaceId}
      currentSession={currentSession}
      isDraftShown={isDraftShown}
      renderedIds={keepAlive.renderedIds}
      activeId={keepAlive.activeId}
    />
  );
};
