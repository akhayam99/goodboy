export type ReviewTopic = {
  readonly id: string;
  readonly author: string;
  readonly path: string;
  readonly line: number;
  readonly body: string;
  readonly reply: string;
};

export const REVIEW_TOPICS: readonly [ReviewTopic, ReviewTopic, ReviewTopic] = [
  {
    id: 'retry-cap',
    author: 'kenji-w',
    path: 'src/webhooks/retryPolicy.ts',
    line: 42,
    body: 'The retry loop has no cap. Can we back off and stop after six attempts?',
    reply: 'Capped the retry loop at six attempts with exponential backoff.',
  },
  {
    id: 'payload-log',
    author: 'omar-t',
    path: 'src/webhooks/logging.ts',
    line: 12,
    body: 'This debug line prints the whole payload, email address included.',
    reply: 'Only the event id and the status code are logged now.',
  },
  {
    id: 'timeout-config',
    author: 'nadia-p',
    path: 'src/webhooks/timeoutConfig.ts',
    line: 6,
    body: 'The request timeout is hardcoded to 30 seconds. Move it to config?',
    reply: 'The timeout now comes from config and still defaults to 30 seconds.',
  },
];
