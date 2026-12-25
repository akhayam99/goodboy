import type { MailList } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { mailCommands } from '../../../features/mail/mailCommands';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { mailListKeptOf } from './mailListKeptOf';
import { mailWrites } from './mailWrites';
import { shownMailAccountsOf } from './shownMailAccountsOf';
import type { LoadMailParams } from './types';

const READ_BACK_MS = 30 * 24 * 60 * 60 * 1000;
const NOTHING_LISTED: MailList = { items: [], failedAccounts: [] };

export const loadMail = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId }: LoadMailParams): Promise<void> => {
    const claimed = mailWrites.loads.claim({ key: `inbox:${workspaceId}` });
    const now = Date.now();
    const since = now - READ_BACK_MS;
    try {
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
};
