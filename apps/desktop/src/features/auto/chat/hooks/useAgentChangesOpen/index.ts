import { useCallback } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: string | null;
};

export const useAgentChangesOpen = ({ sessionId, mountId }: Params): (() => void) | null => {
  const openDrawer = useAppStore((store) => store.openDrawer);
  const worktreePath = useAppStore((store) => {
    if (mountId === null) {
      return null;
    }
    const mount = (store.sessionProjectMounts[sessionId] ?? []).find(
      (candidate) => candidate.mountId === mountId,
    );
    return mount === undefined ? null : mount.worktreePath;
  });
  const open = useCallback(() => {
    if (worktreePath === null) {
      return;
    }
    openDrawer({
      kind: 'file-diff',
      sessionId,
      payload: { source: { kind: 'worktree', worktreePath }, path: null },
    });
  }, [openDrawer, sessionId, worktreePath]);
  return worktreePath === null ? null : open;
};
