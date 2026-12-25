import { useMemo } from 'react';
import { chosenModeOf } from '@goodboy/core/auto';
import type { ClaudePermissionMode, SessionId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';

export type ModeHold = Readonly<{
  chosen: ClaudePermissionMode;
  isFromRules: boolean;
}>;

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId | null;
};

const NOTHING_PICKED = 'bypassPermissions' satisfies ClaudePermissionMode;

export const useModeHold = ({ workspaceId, sessionId }: Params): ModeHold => {
  const workspaceMode = useAppStore(
    (state) =>
      state.workspaces.find((workspace) => workspace.id === workspaceId)?.defaultPermissionMode ??
      NOTHING_PICKED,
  );
  const sessionMode = useAppStore((state) =>
    sessionId === null
      ? NOTHING_PICKED
      : (sessionById(state.sessions, sessionId)?.permissionMode ?? NOTHING_PICKED),
  );
  return useMemo(() => {
    const chosen = chosenModeOf({ workspaceMode, sessionMode });
    return { chosen, isFromRules: chosen === workspaceMode };
  }, [sessionMode, workspaceMode]);
};
