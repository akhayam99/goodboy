import type { MailMessage } from '@goodboy/types';
import { mailDomainOf } from './mailDomainOf';
import { registrableDomainOf } from './registrableDomainOf';

type Params = { readonly messages: ReadonlyArray<MailMessage> };

export const mailWrittenDomainsOf = ({ messages }: Params): ReadonlySet<string> =>
  new Set(
    messages
      .filter((message) => message.box === 'sent')
      .flatMap((message) => [...message.to, ...message.cc])
      .map((address) =>
        registrableDomainOf({ domain: mailDomainOf({ address: address.toLowerCase() }) }),
      )
      .filter((domain) => domain !== ''),
  );
