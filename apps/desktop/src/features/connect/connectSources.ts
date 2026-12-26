import type { ConnectSource } from './connectSource';

const GITLAB_SCOPES = 'https://docs.gitlab.com/security/tokens/access_token_scopes/';

const GITHUB_SCOPES =
  'https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps';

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
} as const satisfies Readonly<Record<string, ConnectSource>>;
