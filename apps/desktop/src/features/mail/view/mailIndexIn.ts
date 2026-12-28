import type { MailMessage } from '@goodboy/types';
import { mailUidKeyOf } from './mailUidKeyOf';

type Params = {
  readonly mails: ReadonlyArray<MailMessage>;
  readonly message: MailMessage;
};

export const mailIndexIn = ({ mails, message }: Params): number => {
  const uidKey = mailUidKeyOf({ message });
  const own = mails.findIndex((mail) => mailUidKeyOf({ message: mail }) === uidKey);
  return own >= 0
    ? own
    : mails.findIndex(
        (mail) => mail.id === message.id && mail.from.address === message.from.address,
      );
};
