import type { WorkspaceId } from '@goodboy/types';
import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../store';
import { shownMailAccountsOf } from '../../../../store/slices/mail/shownMailAccountsOf';
import { isMainOrOnlyWindow } from '../../../workspace/isMainOrOnlyWindow';
import { mailCommands } from '../../mailCommands';
import { reportMailWatch } from '../../reportMailWatch';

const FOCUS_EVERY_MS = 30 * 1000;
const WAKING_EVERY_MS = 5 * 1000;

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly shownKey: string;
};

export const useMailSync = ({ workspaceId, shownKey }: Params): void => {
  const [isMain] = useState(isMainOrOnlyWindow);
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

  useEffect(() => {
    if (!isMain || shownKey === '') {
      return;
    }
    let isLive = true;
    void shownMailAccountsOf({ workspaceId }).then(async (shown) => {
      if (isLive) {
        await mailCommands
          .watch({ accounts: shown })
          .catch((error: unknown) => reportMailWatch({ error, workspaceId }));
      }
    });
    return () => {
      isLive = false;
      void mailCommands
        .watch({ accounts: [] })
        .catch((error: unknown) => reportMailWatch({ error, workspaceId }));
    };
  }, [workspaceId, shownKey, isMain]);

  useEffect(() => {
    let isLive = true;
    let unlisten: (() => void) | null = null;
    const reload = (): void =>
      void useAppStore.getState().loadMail({ workspaceId, canOpenMail: false });
    void mailCommands.listenChanged({ onChanged: reload }).then((stop) => {
      if (!isLive) {
        stop();
        return;
      }
      unlisten = stop;
    });
    let focusReadAt = 0;
    const reloadOnFocus = (): void => {
      const readAt = useAppStore.getState().mailInboxes[workspaceId]?.readAt ?? 0;
      const now = Date.now();
      if (now - Math.max(readAt, focusReadAt) < FOCUS_EVERY_MS) {
        return;
      }
      focusReadAt = now;
      reload();
    };
    window.addEventListener('focus', reloadOnFocus);
    return () => {
      isLive = false;
      unlisten?.();
      window.removeEventListener('focus', reloadOnFocus);
    };
  }, [workspaceId]);
};
