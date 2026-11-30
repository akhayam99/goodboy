import type { SessionId } from '@goodboy/types';
import { sessionTitle } from '../../../../../shared/utils/sessionTitle';
import { useAppStore } from '../../../../../store';
import { selectSessionById } from '../../../../../store/slices/sessions/selectSessionById';

type Params = {
  readonly sessionId: SessionId | null;
};

export const useToolScope = ({ sessionId }: Params): string | null =>
  useAppStore((state) => {
    const session = selectSessionById(state, sessionId);
    if (session !== null) {
      return sessionTitle({ session });
    }
    return (
      state.workspaces.find((workspace) => workspace.id === state.currentWorkspaceId)?.name ?? null
    );
  });
