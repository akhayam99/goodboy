import type { WorkspaceId } from '@goodboy/types';
import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import { useMailMoments } from '../useMailMoments';
import { useMailWatch } from '../useMailWatch';

const WAKING_EVERY_MS = 5 * 1000;

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly shownKey: string;
};

export const useMailSync = ({ workspaceId, shownKey }: Params): void => {
  const readAt = useAppStore((state) => state.mailInboxes[workspaceId]?.readAt ?? null);
  const againInMs = useAppStore((state) => {
    const list = state.mailInboxes[workspaceId]?.list ?? null;
    if (list !== null && list.waitMs > 0) {
      return list.waitMs;
    }
    return list?.isWaking === true ? WAKING_EVERY_MS : null;
  });

  useEffect(() => {
    if (readAt === null || againInMs === null) {
      return;
    }
    const timer = window.setTimeout(
      () => void useAppStore.getState().loadMail({ workspaceId, canOpenMail: false }),
      againInMs,
    );
    return () => window.clearTimeout(timer);
  }, [workspaceId, readAt, againInMs]);

  useEffect(() => {
    void useAppStore.getState().loadMail({ workspaceId, canOpenMail: false });
    return () => useAppStore.getState().leaveMail({ workspaceId });
  }, [workspaceId, shownKey]);

  useMailWatch({ workspaceId, shownKey });
  useMailMoments({ workspaceId });
};
