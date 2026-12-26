import type { ConnectSource } from './connectSource';

const GITLAB_SCOPES = 'https://docs.gitlab.com/security/tokens/access_token_scopes/';

const GITHUB_SCOPES =
  'https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps';

const BITBUCKET_RIGHTS =
  'https://support.atlassian.com/bitbucket-cloud/docs/api-token-permissions/';
const SLACK_SCOPES = 'https://docs.slack.dev/reference/scopes/';

const BITBUCKET_READ = [
  { id: 'read:user:bitbucket', why: 'Know who you are.' },
  { id: 'read:workspace:bitbucket', why: 'Find your workspace.' },
  { id: 'read:repository:bitbucket', why: 'Read repositories and branches.' },
  { id: 'read:pullrequest:bitbucket', why: 'Read and comment pull requests.' },
] as const;

const SLACK_READ = [
  { id: 'channels:read', why: 'Find the public channels you joined.' },
  { id: 'channels:history', why: 'Read their messages.' },
  { id: 'users:read', why: 'Show names, not ids.' },
] as const;

export const CONNECT_SOURCES = {
  github: {
    pageUrl: 'https://github.com/settings/tokens/new',
    pageSourceUrl:
      'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens',
    read: {
      rights: [{ id: 'repo', why: 'Read and push code, open pull requests, reply.' }],
      sourceUrl: GITHUB_SCOPES,
    },
    write: {
      rights: [
        { id: 'repo', why: 'Read and push code, open pull requests, reply.' },
        { id: 'workflow', why: 'Push workflow files.' },
      ],
      sourceUrl: GITHUB_SCOPES,
    },
  },
  gitlab: {
    pageUrl: '/-/user_settings/personal_access_tokens',
    pageSourceUrl: 'https://docs.gitlab.com/user/profile/personal_access_tokens/',
    read: {
      rights: [
        {
          id: 'read_api',
          why: 'Read your issues and merge requests. It changes nothing in GitLab.',
        },
      ],
      sourceUrl: GITLAB_SCOPES,
    },
    write: {
      rights: [
        {
          id: 'api',
          why: 'Read your projects, open and merge merge requests, reply to comments.',
        },
      ],
      sourceUrl: GITLAB_SCOPES,
    },
  },
  bitbucket: {
    pageUrl: 'https://id.atlassian.com/manage-profile/security/api-tokens',
    pageSourceUrl: 'https://support.atlassian.com/bitbucket-cloud/docs/create-an-api-token/',
    read: {
      rights: BITBUCKET_READ,
      sourceUrl: BITBUCKET_RIGHTS,
    },
    write: {
      rights: [
        ...BITBUCKET_READ,
        { id: 'write:pullrequest:bitbucket', why: 'Open, approve and merge pull requests.' },
      ],
      sourceUrl: BITBUCKET_RIGHTS,
    },
  },
  jira: {
    pageUrl: 'https://id.atlassian.com/manage-profile/security/api-tokens',
    pageSourceUrl:
      'https://support.atlassian.com/atlassian-account/docs/manage-api-tokens-for-your-atlassian-account/',
    read: {
      rights: [],
      sourceUrl:
        'https://support.atlassian.com/atlassian-account/docs/manage-api-tokens-for-your-atlassian-account/',
    },
    write: null,
  },
  linear: {
    pageUrl: 'https://linear.app/settings/account/security',
    pageSourceUrl: 'https://linear.app/docs/api-and-webhooks',
    read: {
      rights: [{ id: 'Read', why: 'Read your issues and comments. It changes nothing.' }],
      sourceUrl: 'https://linear.app/docs/api-and-webhooks',
    },
    write: {
      rights: [
        { id: 'Read', why: 'Read your issues and comments.' },
        { id: 'Write', why: 'Reply, change the status and the description.' },
      ],
      sourceUrl: 'https://linear.app/docs/api-and-webhooks',
    },
  },
  sentry: {
    pageUrl: 'https://sentry.io/settings/account/api/auth-tokens/',
    pageSourceUrl: 'https://docs.sentry.io/account/auth-tokens/',
    read: {
      rights: [
        { id: 'org:read', why: 'Find your organizations.' },
        { id: 'project:read', why: 'Find your projects.' },
        { id: 'event:read', why: 'Read issues and their events.' },
      ],
      sourceUrl: 'https://docs.sentry.io/api/permissions/',
    },
    write: null,
  },
  slack: {
    pageUrl: 'https://api.slack.com/apps',
    pageSourceUrl: 'https://docs.slack.dev/app-manifests/configuring-apps-with-app-manifests',
    read: {
      rights: SLACK_READ,
      sourceUrl: SLACK_SCOPES,
    },
    write: {
      rights: [
        ...SLACK_READ,
        { id: 'chat:write', why: 'Send your replies, as you.' },
        { id: 'reactions:write', why: 'Add reactions, as you.' },
      ],
      sourceUrl: SLACK_SCOPES,
    },
  },
} as const satisfies Readonly<Record<string, ConnectSource>>;
