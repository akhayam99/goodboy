import type { MailList, WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { mailCommands } from '../../../features/mail/mailCommands';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { mailListKeptOf } from './mailListKeptOf';
import { mailWrites } from './mailWrites';
import { shownMailAccountsOf } from './shownMailAccountsOf';
import type { LoadMailParams } from './types';

const READ_BACK_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_READS = 40;
const NOTHING_LISTED: MailList = {
  items: [],
  failedAccounts: [],
  isCut: false,
  isPartial: false,
};

type ReadParams = SliceDeps & LoadMailParams;

type Running = {
  isAgain: boolean;
  done: Promise<void>;
};

const readMail = async ({ set, get, workspaceId }: ReadParams): Promise<void> => {
  const claimed = mailWrites.loads.claim({ key: `inbox:${workspaceId}` });
  const now = Date.now();
  const since = now - READ_BACK_MS;
  try {
    for (let read = 0; read < MAX_READS; read += 1) {
      const accounts = await shownMailAccountsOf({ workspaceId });
      const listed =
        accounts.length === 0
          ? NOTHING_LISTED
          : await mailCommands.list({ request: { accounts, since } });
      const stillShown = await shownMailAccountsOf({ workspaceId });
      if (!claimed.isCurrent()) {
        return;
      }
      set((state) => ({
        mailInboxes: {
          ...state.mailInboxes,
          [workspaceId]: {
            list: mailListKeptOf({
              previous: state.mailInboxes[workspaceId]?.list ?? null,
              listed,
              shownIds: new Set(stillShown.map((account) => account.id)),
              since,
            }),
            readAt: now,
            error: null,
          },
        },
      }));
      if (!listed.isPartial) {
        return;
      }
    }
  } catch (error) {
    if (!claimed.isCurrent()) {
      return;
    }
    set((state) => ({
      mailInboxes: {
        ...state.mailInboxes,
        [workspaceId]: {
          list: state.mailInboxes[workspaceId]?.list ?? null,
          readAt: state.mailInboxes[workspaceId]?.readAt ?? null,
          error: formatError(error),
        },
      },
    }));
    await get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't load your mail",
      error,
      workspaceId,
      coalesceKey: `mail-load:${workspaceId}`,
    });
  }
};

export const loadMail = ({ set, get }: SliceDeps) => {
  const running = new Map<WorkspaceId, Running>();
  return ({ workspaceId }: LoadMailParams): Promise<void> => {
    const current = running.get(workspaceId);
    if (current !== undefined) {
      current.isAgain = true;
      return current.done;
    }
    const next: Running = { isAgain: false, done: Promise.resolve() };
    running.set(workspaceId, next);
    next.done = (async () => {
      try {
        do {
          next.isAgain = false;
          await readMail({ set, get, workspaceId });
        } while (next.isAgain);
      } finally {
        running.delete(workspaceId);
      }
    })();
    return next.done;
  };
};
