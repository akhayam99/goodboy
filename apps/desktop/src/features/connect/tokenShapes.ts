export type TokenOwner =
  'github' | 'gitlab' | 'linear' | 'sentry' | 'slack' | 'atlassian' | 'other';

type TokenRefusal = {
  readonly title: string;
  readonly help: string;
};

export type TokenShape = {
  readonly prefix: string;
  readonly pattern?: RegExp;
  readonly start: string;
  readonly owner: TokenOwner;
  readonly from: string;
  readonly sourceUrl?: string;
  readonly refusal?: TokenRefusal;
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

const atlassian = { owner: 'atlassian', from: 'Atlassian' } as const;
const COPY_USER_TOKEN = 'Copy the User OAuth Token, it starts with xoxp.';
const SHORT_SLACK: TokenRefusal = {
  title: 'This key stops working after a few hours',
  help: COPY_USER_TOKEN,
};
const OLD_SLACK: TokenRefusal = {
  title: 'Slack no longer gives this kind of token',
  help: COPY_USER_TOKEN,
};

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
  {
    ...sentry,
    prefix: 'sntrys_',
    start: 'sntrys',
    refusal: {
      title: 'This token belongs to an organization',
      help: 'Make a personal one instead.',
    },
  },
  { ...slack, prefix: 'xoxp-', start: 'xoxp' },
  { ...slack, prefix: 'xoxe.', start: 'xoxe', refusal: SHORT_SLACK },
  { ...slack, prefix: 'xoxe-', start: 'xoxe', refusal: SHORT_SLACK },
  {
    ...slack,
    prefix: 'xwfp-',
    start: 'xwfp',
    refusal: { title: 'This is the token of a workflow', help: COPY_USER_TOKEN },
  },
  {
    ...slack,
    prefix: 'xoxb-',
    start: 'xoxb',
    refusal: {
      title: 'This is the token of a bot',
      help: COPY_USER_TOKEN,
    },
  },
  {
    ...slack,
    prefix: 'xapp-',
    start: 'xapp',
    refusal: {
      title: 'This is the token of an app',
      help: COPY_USER_TOKEN,
    },
  },
  {
    prefix: 'sk-or-v1-',
    start: 'sk-or-v1',
    owner: 'other',
    from: 'OpenRouter',
    sourceUrl: 'https://openrouter.ai/docs/api/reference/authentication',
  },
  { ...slack, prefix: 'xoxa-', start: 'xoxa', refusal: OLD_SLACK },
  { ...slack, prefix: 'xoxr-', start: 'xoxr', refusal: OLD_SLACK },
  { ...slack, prefix: 'xoxs-', start: 'xoxs', refusal: OLD_SLACK },
  { ...atlassian, prefix: 'ATATT', start: 'ATATT' },
  { ...atlassian, prefix: 'ATBB', start: 'ATBB' },
  { owner: 'other', prefix: 'sk-ant-', start: 'sk-ant', from: 'Anthropic' },
  { owner: 'other', prefix: 'sk-', start: 'sk', from: 'an AI provider' },
  { owner: 'other', prefix: 'AKIA', start: 'AKIA', from: 'AWS' },
  { owner: 'other', prefix: 'ASIA', start: 'ASIA', from: 'AWS' },
  { owner: 'other', prefix: 'AIza', start: 'AIza', from: 'Google' },
  { owner: 'other', prefix: 'ya29.', start: 'ya29', from: 'Google' },
  { owner: 'other', prefix: 'npm_', start: 'npm', from: 'npm' },
  { owner: 'other', prefix: 'sk_live_', start: 'sk_live', from: 'a payment service' },
  { owner: 'other', prefix: 'rk_live_', start: 'rk_live', from: 'a payment service' },
  {
    owner: 'other',
    prefix: 'ey',
    pattern: /^ey[\w-]+\.[\w-]+\.[\w-]+$/,
    start: 'ey',
    from: 'a web sign in',
  },
];
