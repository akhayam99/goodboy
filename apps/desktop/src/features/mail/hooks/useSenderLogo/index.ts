import type { MailMessage } from '@goodboy/types';
import { useContext, useEffect, useState } from 'react';
import { mailDomainOf } from '../../view/mailDomainOf';
import { registrableDomainOf } from '../../view/registrableDomainOf';
import { MailWrittenDomainsContext } from '../../components/MailWrittenDomainsContext';
import { isListedDomain } from '../../view/isListedDomain';
import { SENDER_LOGO_ANSWERS } from '../../SENDER_LOGO_ANSWERS';
import { readSenderLogo } from '../../readSenderLogo';

type Params = { readonly message: MailMessage | null };

type Found = {
  readonly domain: string;
  readonly logo: string | null;
};

export const useSenderLogo = ({ message }: Params): string | null => {
  const domain =
    message === null || !message.isVerified
      ? null
      : registrableDomainOf({
          domain: mailDomainOf({ address: message.from.address.toLowerCase() }),
        });
  const written = useContext(MailWrittenDomainsContext);
  const isAsked =
    domain !== null &&
    (isListedDomain({ domain }) || written.has(domain) || SENDER_LOGO_ANSWERS.has(domain));
  const [found, setFound] = useState<Found | null>(null);

  useEffect(() => {
    if (domain === null || domain === '' || !isAsked) {
      return;
    }
    let isCurrent = true;
    void readSenderLogo({ domain }).then((logo) => {
      if (isCurrent) {
        setFound({ domain, logo });
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [domain, isAsked]);

  return found !== null && found.domain === domain ? found.logo : null;
};
