import type { MailDomainAge, MailSenderLogo } from '@goodboy/types';
import { invokeCommand } from '../../shared/lib/invokeCommand';

type Params = {
  readonly domain: string;
};

export const senderCommands = {
  logo: ({ domain }: Params): Promise<MailSenderLogo> =>
    invokeCommand<MailSenderLogo>('mail_sender_logo', { domain }),
  domainAge: ({ domain }: Params): Promise<MailDomainAge> =>
    invokeCommand<MailDomainAge>('mail_domain_age', { domain }),
};
