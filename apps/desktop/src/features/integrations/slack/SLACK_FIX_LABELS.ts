import type { SlackFix } from './slackRefusalTypes';

export const SLACK_FIX_LABELS = {
  'let-it-reply': 'Let it reply',
  'let-it-react': 'Let it react',
  'connect-again': 'Connect again',
  'open-in-slack': 'Open in Slack',
} as const satisfies Readonly<Record<SlackFix, string>>;
