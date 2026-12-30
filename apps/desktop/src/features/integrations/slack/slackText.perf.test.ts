// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { slackMrkdwnToMarkdown } from './slackMrkdwnToMarkdown';
import { slackPlainTextOf } from './slackPlainTextOf';

const HOSTILE = [
  '*'.repeat(40_000),
  '*a '.repeat(13_000),
  '_a '.repeat(13_000),
  '<'.repeat(40_000),
  '['.repeat(40_000),
  '[a'.repeat(20_000),
  '`'.repeat(40_000),
  '&lt;'.repeat(10_000),
  ' '.repeat(40_000),
  '\n'.repeat(40_000),
];

describe('a hostile message of 40,000 characters', () => {
  it('is drawn and shortened in bounded time', () => {
    const started = performance.now();
    HOSTILE.forEach((text) => {
      slackMrkdwnToMarkdown({ text });
      slackPlainTextOf({ text });
    });

    expect(performance.now() - started).toBeLessThan(1500);
  });
});
