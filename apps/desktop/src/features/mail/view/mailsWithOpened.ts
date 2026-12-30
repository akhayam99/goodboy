import type { MailMessage } from '@goodboy/types';
import { mailUidKeyOf } from './mailUidKeyOf';

type Params = {
  readonly mails: ReadonlyArray<MailMessage>;
  readonly opened: MailMessage;
};

export const mailsWithOpened = ({ mails, opened }: Params): ReadonlyArray<MailMessage> => {
  const openedKey = mailUidKeyOf({ message: opened });
  return mails.map((mail) => (mailUidKeyOf({ message: mail }) === openedKey ? opened : mail));
};
