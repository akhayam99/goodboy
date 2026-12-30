import type { MailAccountId, MailFailureKind } from '@goodboy/types';
import type { MailInbox } from '../../store/slices/mail/state';

type Params = {
  readonly inbox: MailInbox | undefined;
};

const REFUSED: ReadonlySet<MailFailureKind> = new Set([
  'sign_in_refused',
  'imap_off',
  'org_refused',
  'refused',
]);

export const refusedMailIdsOf = ({ inbox }: Params): ReadonlyArray<MailAccountId> =>
  (inbox?.list?.failedAccounts ?? [])
    .filter((failure) => REFUSED.has(failure.kind))
    .map((failure) => failure.accountId);
