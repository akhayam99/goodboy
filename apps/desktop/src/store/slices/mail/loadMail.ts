import type { MailList } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { mailCommands } from '../../../features/mail/mailCommands';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { mailListKeptOf } from './mailListKeptOf';
import { mailWrites } from './mailWrites';
import { shownMailAccountsOf } from './shownMailAccountsOf';
import type { LoadMailParams, MailFilling } from './types';

const READ_BACK_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_READS = 200;
const BREATH_MS = 300;
const NOTHING_LISTED: MailList = {
  items: [],
  failedAccounts: [],
  sentMissing: [],
  isCut: false,
  isPartial: false,
  missed: 0,
  isWaking: false,
  isBusy: false,
  waitMs: 0,
};

type ReadParams = SliceDeps & LoadMailParams;

const breathe = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, BREATH_MS);
  });

const readMail = async ({ set, get, workspaceId, canOpenMail }: ReadParams): Promise<boolean> => {
  const claimed = mailWrites.loads.claim({ key: `inbox:${workspaceId}` });
  const now = Date.now();
  const since = now - READ_BACK_MS;
  try {
    const accounts = await shownMailAccountsOf({ workspaceId });
    const listed =
      accounts.length === 0
        ? NOTHING_LISTED
        : await mailCommands.list({ request: { accounts, since, canOpenMail } });
    const stillShown = await shownMailAccountsOf({ workspaceId });
    if (!claimed.isCurrent()) {
      return false;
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
          isStopped: false,
        },
      },
    }));
    return listed.isPartial && listed.waitMs === 0;
  } catch (error) {
    if (!claimed.isCurrent()) {
      return false;
    }
    set((state) => ({
      mailInboxes: {
        ...state.mailInboxes,
        [workspaceId]: {
          list: state.mailInboxes[workspaceId]?.list ?? null,
          readAt: state.mailInboxes[workspaceId]?.readAt ?? null,
          error: formatError(error),
          isStopped: false,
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
    return false;
  }
};

type StopParams = Pick<SliceDeps, 'set'> & Pick<LoadMailParams, 'workspaceId'>;

const stopReading = ({ set, workspaceId }: StopParams): void =>
  set((state) => {
    const inbox = state.mailInboxes[workspaceId];
    return inbox === undefined
      ? {}
      : { mailInboxes: { ...state.mailInboxes, [workspaceId]: { ...inbox, isStopped: true } } };
  });

export const loadMail =
  ({ set, get }: SliceDeps) =>
  ({ workspaceId, canOpenMail }: LoadMailParams): Promise<void> => {
    const { fillings } = mailWrites;
    const current = fillings.get(workspaceId);
    if (current !== undefined) {
      current.isAgain = true;
      current.isLeft = false;
      current.canOpenMail = current.canOpenMail || canOpenMail;
      return current.done;
    }
    const next: MailFilling = {
      isAgain: false,
      isLeft: false,
      canOpenMail,
      done: Promise.resolve(),
    };
    fillings.set(workspaceId, next);
    next.done = (async () => {
      try {
        for (let read = 1; ; read += 1) {
          const canOpen = next.canOpenMail;
          next.isAgain = false;
          next.canOpenMail = false;
          const hasMore = await readMail({ set, get, workspaceId, canOpenMail: canOpen });
          if (hasMore && !next.isLeft && read < MAX_READS) {
            await breathe();
          }
          const isGoingOn = next.isAgain || (hasMore && read < MAX_READS);
          if (hasMore && !next.isLeft && !isGoingOn) {
            stopReading({ set, workspaceId });
          }
          if (next.isLeft || !isGoingOn) {
            return;
          }
        }
      } finally {
        if (fillings.get(workspaceId) === next) {
          fillings.delete(workspaceId);
        }
      }
    })();
    return next.done;
  };
