import { githubEventOf } from './githubEventOf';
import { gitlabEventOf } from './gitlabEventOf';
import type { HostEvent, MailItem } from './mailRuleTypes';

type Params = { readonly mail: MailItem };

export const hostEventOf = ({ mail }: Params): HostEvent | null => {
  if (!mail.isVerified) {
    return null;
  }
  return githubEventOf({ mail }) ?? gitlabEventOf({ mail });
};
