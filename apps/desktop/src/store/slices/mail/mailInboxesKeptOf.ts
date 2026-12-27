import type { MailAccountId } from '@goodboy/types';
import type { MailInbox, MailState } from './state';

type KeptParams = {
  readonly workspaceId: string;
  readonly accountId: MailAccountId;
};

type Params = {
  readonly inboxes: MailState['mailInboxes'];
  readonly isKept: (params: KeptParams) => boolean;
};

export const mailInboxesKeptOf = ({ inboxes, isKept }: Params): MailState['mailInboxes'] => {
  const entries: ReadonlyArray<readonly [string, MailInbox | undefined]> = Object.entries(inboxes);
  return Object.fromEntries(
    entries.map(([workspaceId, inbox]) => {
      if (inbox === undefined || inbox.list === null) {
        return [workspaceId, inbox];
      }
      const { items, failedAccounts, sentMissing } = inbox.list;
      const list = {
        ...inbox.list,
        items: items.filter(({ accountId }) => isKept({ workspaceId, accountId })),
        failedAccounts: failedAccounts.filter(({ accountId }) =>
          isKept({ workspaceId, accountId }),
        ),
        sentMissing: sentMissing.filter((accountId) => isKept({ workspaceId, accountId })),
      };
      return [workspaceId, { ...inbox, list }];
    }),
  );
};
