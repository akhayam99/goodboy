import type { MailMessage } from '@goodboy/types';
import { imitationOf } from './imitationOf';
import { isDomainWithin } from './isDomainWithin';
import { knownMailPeopleOf } from './knownMailPeopleOf';
import { MAIL_BRANDS } from './MAIL_BRANDS';
import { namesakeOf } from './namesakeOf';
import { mailDomainOf } from './mailDomainOf';
import type { MailImitation } from './mailViewTypes';
import { registrableDomainOf } from './registrableDomainOf';

type Params = {
  readonly message: MailMessage;
  readonly messages: ReadonlyArray<MailMessage>;
};

export type MailSenderFacts = {
  readonly domain: string;
  readonly signedBy: string | null;
  readonly firstSeenAt: number;
  readonly mailCount: number;
  readonly foreignLinkHosts: ReadonlyArray<string>;
  readonly imitation: MailImitation | null;
  readonly namesake: string | null;
};

export const senderFactsOf = ({ message, messages }: Params): MailSenderFacts => {
  const address = message.from.address.toLowerCase();
  const domain = registrableDomainOf({ domain: mailDomainOf({ address }) });
  const theirs = messages.filter(({ from }) => from.address.toLowerCase() === address);
  const knownPeople = knownMailPeopleOf({ messages });
  return {
    domain,
    signedBy: message.signedBy,
    firstSeenAt: Math.min(message.at, ...theirs.map(({ at }) => at)),
    mailCount: theirs.length,
    foreignLinkHosts: [...new Set(message.linkHosts.map((host) => host.toLowerCase()))].filter(
      (host) => !isDomainWithin({ domain: host, parent: domain }),
    ),
    imitation: imitationOf({
      message,
      knownPeople,
      knownBrands: MAIL_BRANDS,
    }),
    namesake: namesakeOf({ message, knownPeople }),
  };
};
