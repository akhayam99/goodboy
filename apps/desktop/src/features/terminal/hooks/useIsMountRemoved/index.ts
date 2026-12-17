import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import {
  mountIdOfWorktreeKey,
  sessionIdOfWorktreeKey,
} from '../../../../store/slices/terminal/terminalWorktree';

type Params = {
  readonly worktreeKey: string;
  readonly sessionId: SessionId | null;
};

export const useIsMountRemoved = ({ worktreeKey, sessionId }: Params): boolean =>
  useAppStore((state) => {
    const mountId = mountIdOfWorktreeKey({ key: worktreeKey });
    const ownerId = sessionIdOfWorktreeKey({ key: worktreeKey }) ?? sessionId;
    if (mountId === null || ownerId === null) {
      return false;
    }
    return !(state.sessionProjectMounts[ownerId] ?? []).some((mount) => mount.mountId === mountId);
  });
