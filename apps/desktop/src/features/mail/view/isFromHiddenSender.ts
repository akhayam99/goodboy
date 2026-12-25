import type { MailHide, MailMessage } from '@goodboy/types';
import { isDomainWithin } from './isDomainWithin';
import { mailDomainOf } from './mailDomainOf';

type Params = {
  readonly message: MailMessage;
  readonly hides: ReadonlyArray<MailHide>;
};

export const isFromHiddenSender = ({ message, hides }: Params): boolean => {
  if (message.box !== 'inbox') {
    return false;
  }
  const address = message.from.address.toLowerCase();
  const domain = mailDomainOf({ address });
  return hides.some(({ kind, value }) => {
    if (kind !== 'sender') {
      return false;
    }
    return value.includes('@') ? value === address : isDomainWithin({ domain, parent: value });
  });
};
