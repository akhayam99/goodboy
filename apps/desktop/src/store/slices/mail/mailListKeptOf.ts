import type { MailAccountId, MailList } from '@goodboy/types';
import { mailUidKeyOf } from '../../../features/mail/view/mailUidKeyOf';

type Params = {
  readonly previous: MailList | null;
  readonly listed: MailList;
  readonly shownIds: ReadonlySet<MailAccountId>;
  readonly since: number;
};

export const mailListKeptOf = ({ previous, listed, shownIds, since }: Params): MailList => {
  const failed = new Set(listed.failedAccounts.map((failure) => failure.accountId));
  const fresh = new Set(listed.items.map((message) => mailUidKeyOf({ message })));
  const kept = (previous?.items ?? []).filter(
    (message) =>
      failed.has(message.accountId) && message.at >= since && !fresh.has(mailUidKeyOf({ message })),
  );
  return {
    items: [...listed.items, ...kept].filter((message) => shownIds.has(message.accountId)),
    failedAccounts: listed.failedAccounts.filter((failure) => shownIds.has(failure.accountId)),
    sentMissing: listed.sentMissing.filter((accountId) => shownIds.has(accountId)),
    isCut: listed.isCut || (failed.size > 0 && previous?.isCut === true),
    isPartial: listed.isPartial,
    missed: listed.missed,
    isWaking: listed.isWaking,
    isBusy: listed.isBusy,
    waitMs: listed.waitMs,
    listedAt: listed.listedAt ?? previous?.listedAt ?? null,
  };
};
