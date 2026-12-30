import type { MailAccountId, WorkspaceId } from '@goodboy/types';
import { useEffect } from 'react';
import { startPoll } from '../../../../shared/lib/usePoll/startPoll';
import { useAppStore } from '../../../../store';
import { mailCommands } from '../../mailCommands';
import { mailReadEveryMsOf } from '../../mailReadEveryMsOf';
import { watchMail } from '../../watchMail';

const TICK_MS = 30 * 1000;
const ASLEEP_MS = 90 * 1000;
const SEEN_EVERY_MS = 60 * 1000;

type Params = {
  readonly workspaceId: WorkspaceId;
};

type ChangedParams = {
  readonly accountId: MailAccountId;
};

const isWindowHidden = (): boolean => document.visibilityState === 'hidden';

export const useMailMoments = ({ workspaceId }: Params): void => {
  useEffect(() => {
    let askedAt = Date.now();
    let seenAt = 0;
    let tickedAt = Date.now();
    const inboxNow = () => useAppStore.getState().mailInboxes[workspaceId];

    const readAgain = (): void => {
      askedAt = Date.now();
      void useAppStore.getState().loadMail({ workspaceId, canOpenMail: false });
      void watchMail({ workspaceId, isRestart: false });
    };
    const startAgain = (): void => {
      askedAt = Date.now();
      seenAt = askedAt;
      void useAppStore.getState().loadMail({ workspaceId, canOpenMail: false, isFresh: true });
      void watchMail({ workspaceId, isRestart: true });
    };
    const readWhenSeen = (): void => {
      const now = Date.now();
      const listedAt = inboxNow()?.list?.listedAt ?? 0;
      if (isWindowHidden() || now - Math.max(listedAt, seenAt) < SEEN_EVERY_MS) {
        return;
      }
      askedAt = now;
      seenAt = now;
      void useAppStore.getState().loadMail({ workspaceId, canOpenMail: false, isFresh: true });
    };
    const tick = (): void => {
      const now = Date.now();
      const passed = now - tickedAt;
      tickedAt = now;
      const isHidden = isWindowHidden();
      if (!isHidden && passed > ASLEEP_MS) {
        startAgain();
        return;
      }
      const inbox = inboxNow();
      const lastAt = Math.max(inbox?.readAt ?? 0, askedAt);
      if (now - lastAt >= mailReadEveryMsOf({ inbox, isHidden })) {
        readAgain();
      }
    };
    const readChanged = ({ accountId }: ChangedParams): void => {
      const isShown = useAppStore
        .getState()
        .mailWorkspaceAccounts.some(
          (row) => row.workspaceId === workspaceId && row.accountId === accountId,
        );
      if (isShown) {
        void useAppStore.getState().loadMail({ workspaceId, canOpenMail: false });
      }
    };

    let isLive = true;
    let unlisten: (() => void) | null = null;
    void mailCommands.listenChanged({ onChanged: readChanged }).then((stop) => {
      if (!isLive) {
        stop();
        return;
      }
      unlisten = stop;
    });
    const stopTicking = startPoll({
      run: tick,
      everyMs: TICK_MS,
      gate: 'always',
      isImmediate: false,
    });
    window.addEventListener('focus', readWhenSeen);
    window.addEventListener('online', startAgain);
    document.addEventListener('visibilitychange', readWhenSeen);
    return () => {
      isLive = false;
      unlisten?.();
      stopTicking();
      window.removeEventListener('focus', readWhenSeen);
      window.removeEventListener('online', startAgain);
      document.removeEventListener('visibilitychange', readWhenSeen);
    };
  }, [workspaceId]);
};
