import { describe, expect, it } from 'vitest';
import { spokenReplyOf } from './spokenReplyOf';

describe('the words of an answer that are read aloud', () => {
  it.each([
    ['open brackets', '['.repeat(100_000)],
    ['underscores', '_'.repeat(100_000)],
    ['ticks', '`a'.repeat(50_000)],
    ['full stops', `${'.'.repeat(100_000)}a`],
  ])('stays fast on a long line of %s', (_, markdown) => {
    const started = performance.now();

    spokenReplyOf({ markdown });

    expect(performance.now() - started).toBeLessThan(1_000);
  });
});
