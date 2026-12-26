import type { MailItem } from '../mailRuleTypes';
import { mailOf } from './mailOf';

type Params = Omit<Parameters<typeof mailOf>[0], 'headers'> & {
  readonly reason: string;
  readonly repo?: string;
};

export const githubMailOf = ({ reason, repo = 'ledger-core', ...rest }: Params): MailItem =>
  mailOf({
    from: 'notifications@github.com',
    headers: {
      'x-github-reason': reason,
      'list-id': `harborline/${repo} <${repo}.harborline.github.com>`,
    },
    ...rest,
  });
