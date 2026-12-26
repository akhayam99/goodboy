import type { ConnectSource } from './connectSource';

const GITLAB_SCOPES = 'https://docs.gitlab.com/security/tokens/access_token_scopes/';

export const CONNECT_SOURCES = {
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
