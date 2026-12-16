import type { InboxProvider } from './types';

export const INBOX_SOURCE_NAME: Readonly<Record<InboxProvider, string>> = {
  github: 'GitHub',
  gitlab: 'GitLab',
  linear: 'Linear',
  jira: 'Jira',
  sentry: 'Sentry',
  slack: 'Slack',
  bitbucket: 'Bitbucket',
};
