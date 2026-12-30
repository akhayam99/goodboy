import type { MailAccountId, WorkspaceId } from '@goodboy/types';
import { mailInboxesKeptOf } from './mailInboxesKeptOf';
import type { MailInbox, MailState } from './state';

type Params = {
  readonly inboxes: MailState['mailInboxes'];
  readonly replacedId: MailAccountId;
  readonly workspaceIds: ReadonlySet<WorkspaceId>;
};

type InboxParams = { readonly inbox: MailInbox };

const unreadOf = ({ inbox }: InboxParams): MailInbox => ({
  ...inbox,
  error: null,
  isStopped: false,
  list:
    inbox.list === null
      ? null
      : {
          ...inbox.list,
          isPartial: true,
          missed: 0,
          isWaking: false,
          isBusy: false,
          waitMs: 0,
          listedAt: null,
        },
});

export const mailInboxesUnreadOf = ({
  inboxes,
  replacedId,
  workspaceIds,
}: Params): MailState['mailInboxes'] => {
  const kept = mailInboxesKeptOf({
    inboxes,
    isKept: ({ accountId }) => accountId !== replacedId,
  });
  const unread = [...workspaceIds].flatMap((workspaceId) => {
    const inbox = kept[workspaceId];
    return inbox === undefined ? [] : [[workspaceId, unreadOf({ inbox })] as const];
  });
  return { ...kept, ...Object.fromEntries(unread) };
};
