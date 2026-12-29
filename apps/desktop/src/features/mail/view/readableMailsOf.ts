import type { MailMessage } from '@goodboy/types';
import { mailLockOf } from '../rules/mailLockOf';
import type { MailLock } from '../rules/mailRuleTypes';
import { mailOpenedOf } from './mailOpenedOf';
import { mailUidKeyOf } from './mailUidKeyOf';

type Params = {
  readonly mails: ReadonlyArray<MailMessage>;
  readonly sealed: Readonly<Partial<Record<string, MailLock>>>;
};

type LockParams = { readonly message: MailMessage };

export const readableMailsOf = ({ mails, sealed }: Params): ReadonlyArray<MailMessage> => {
  const lockOf = ({ message }: LockParams) =>
    sealed[mailUidKeyOf({ message })] ?? mailLockOf({ mail: message });
  const opened = mailOpenedOf({ row: { mails } });
  const isClosed =
    opened === null ||
    lockOf({ message: opened }) !== null ||
    mails.some((message) => lockOf({ message }) === 'certain');
  return isClosed ? [] : mails.filter((message) => lockOf({ message }) === null);
};
