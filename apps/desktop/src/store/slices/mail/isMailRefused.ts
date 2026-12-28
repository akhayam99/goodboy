import type { MailAccountId } from '@goodboy/types';
import type { MailInbox, MailState } from './state';

type Params = {
  readonly inboxes: MailState['mailInboxes'];
  readonly accountId: MailAccountId;
};

export const isMailRefused = ({ inboxes, accountId }: Params): boolean =>
  Object.values<MailInbox | undefined>(inboxes).some((inbox) =>
    (inbox?.list?.failedAccounts ?? []).some(
      (failure) => failure.accountId === accountId && failure.kind === 'sign_in_refused',
    ),
  );
