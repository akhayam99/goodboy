import type { MailAccountFailure, MailAccountId } from '@goodboy/types';
import type { MailInbox, MailState } from './state';

type Params = {
  readonly inboxes: MailState['mailInboxes'];
  readonly accountId: MailAccountId;
};

export const mailAccountFailureOf = ({ inboxes, accountId }: Params): MailAccountFailure | null => {
  const failures = Object.values<MailInbox | undefined>(inboxes).flatMap((inbox) =>
    (inbox?.list?.failedAccounts ?? []).filter((failure) => failure.accountId === accountId),
  );
  return failures.find((failure) => failure.kind === 'sign_in_refused') ?? failures[0] ?? null;
};
