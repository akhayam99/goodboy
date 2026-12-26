import type { MailMessage, Project } from '@goodboy/types';
import { remoteHostNameOf } from '../../../shared/lib/remoteHostNameOf';
import { isDomainWithin } from '../view/isDomainWithin';
import { mailDomainOf } from '../view/mailDomainOf';

type Params = {
  readonly messages: ReadonlyArray<MailMessage>;
  readonly projects: ReadonlyArray<Project>;
};

const GITLAB_HEADER = 'x-gitlab-';
const GITLAB_HOST = 'gitlab.com';

export const trustedHostMailsOf = ({ messages, projects }: Params): ReadonlyArray<MailMessage> => {
  const hosts = [
    GITLAB_HOST,
    ...projects.flatMap(
      (project) => remoteHostNameOf({ url: project.remoteUrl ?? '' })?.toLowerCase() ?? [],
    ),
  ];
  return messages.map((message) => {
    const headers = Object.entries(message.headers);
    const domain = mailDomainOf({ address: message.from.address.toLowerCase() });
    const isTrusted = hosts.some((parent) => isDomainWithin({ domain, parent }));
    if (isTrusted || !headers.some(([name]) => name.startsWith(GITLAB_HEADER))) {
      return message;
    }
    const kept = headers.filter(([name]) => !name.startsWith(GITLAB_HEADER));
    return { ...message, headers: Object.fromEntries(kept) };
  });
};
