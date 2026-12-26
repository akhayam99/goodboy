export type TokenOwner = 'github' | 'gitlab' | 'linear' | 'sentry' | 'slack' | 'openrouter';

export type TokenShape = {
  readonly prefix: string;
  readonly start: string;
  readonly owner: TokenOwner;
  readonly from: string;
  readonly sourceUrl: string;
};

const GITHUB_FORMATS =
  'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-authentication-to-github';
const SENTRY_FORMATS = 'https://docs.sentry.io/security-legal-pii/security/token-formats.md';
const SLACK_FORMATS = 'https://docs.slack.dev/authentication/tokens/';
const LINEAR_FORMATS = 'https://linear.app/changelog/2021-08-19-github-secret-scanning';

const github = { owner: 'github', from: 'GitHub', sourceUrl: GITHUB_FORMATS } as const;
const sentry = { owner: 'sentry', from: 'Sentry', sourceUrl: SENTRY_FORMATS } as const;
const slack = { owner: 'slack', from: 'Slack', sourceUrl: SLACK_FORMATS } as const;
const linear = { owner: 'linear', from: 'Linear', sourceUrl: LINEAR_FORMATS } as const;

export const TOKEN_SHAPES: ReadonlyArray<TokenShape> = [
  { ...github, prefix: 'github_pat_', start: 'github_pat' },
  { ...github, prefix: 'ghp_', start: 'ghp' },
  { ...github, prefix: 'gho_', start: 'gho' },
  { ...github, prefix: 'ghu_', start: 'ghu' },
  { ...github, prefix: 'ghs_', start: 'ghs' },
  { ...github, prefix: 'ghr_', start: 'ghr' },
  {
    prefix: 'glpat-',
    start: 'glpat',
    owner: 'gitlab',
    from: 'GitLab',
    sourceUrl: 'https://docs.gitlab.com/security/tokens/',
  },
  { ...linear, prefix: 'lin_api_', start: 'lin_api' },
  { ...linear, prefix: 'lin_oauth_', start: 'lin_oauth' },
  { ...sentry, prefix: 'sntryu_', start: 'sntryu' },
  { ...sentry, prefix: 'sntrys_', start: 'sntrys' },
  { ...slack, prefix: 'xoxp-', start: 'xoxp' },
  { ...slack, prefix: 'xoxb-', start: 'xoxb' },
  { ...slack, prefix: 'xapp-', start: 'xapp' },
  {
    prefix: 'sk-or-v1-',
    start: 'sk-or-v1',
    owner: 'openrouter',
    from: 'OpenRouter',
    sourceUrl: 'https://openrouter.ai/docs/api/reference/authentication',
  },
];
