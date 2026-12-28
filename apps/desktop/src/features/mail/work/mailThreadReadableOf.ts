import type { MailMessage } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { mailLockOf } from '../rules/mailLockOf';
import { mailOpenedOf } from '../view/mailOpenedOf';
import { mailUidKeyOf } from '../view/mailUidKeyOf';

type Params = { readonly mails: ReadonlyArray<MailMessage> };

type LockParams = { readonly message: MailMessage };

export const mailThreadReadableOf = ({ mails }: Params): ReadonlyArray<MailMessage> => {
  const { mailSealed } = useAppStore.getState();
  const lockOf = ({ message }: LockParams) =>
    mailSealed[mailUidKeyOf({ message })] ?? mailLockOf({ mail: message });
  const opened = mailOpenedOf({ row: { mails } });
  const isClosed =
    opened === null ||
    lockOf({ message: opened }) !== null ||
    mails.some((message) => lockOf({ message }) === 'certain');
  return isClosed ? [] : mails.filter((message) => lockOf({ message }) === null);
};
