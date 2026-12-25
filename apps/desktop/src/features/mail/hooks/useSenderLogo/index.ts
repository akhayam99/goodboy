import type { MailMessage } from '@goodboy/types';
import { useEffect, useState } from 'react';
import { mailDomainOf } from '../../view/mailDomainOf';
import { registrableDomainOf } from '../../view/registrableDomainOf';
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
  const [found, setFound] = useState<Found | null>(null);

  useEffect(() => {
    if (domain === null || domain === '') {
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
  }, [domain]);

  return found !== null && found.domain === domain ? found.logo : null;
};
