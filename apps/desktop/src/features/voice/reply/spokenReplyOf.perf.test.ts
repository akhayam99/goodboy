import { describe, expect, it } from 'vitest';
import { spokenReplyOf } from './spokenReplyOf';

describe('the words of an answer that are read aloud', () => {
  it('stays fast on a long line of marks', () => {
    const markdown = '['.repeat(20_000) + '_'.repeat(20_000) + '`a'.repeat(20_000);
    const started = performance.now();

    spokenReplyOf({ markdown });

    expect(performance.now() - started).toBeLessThan(1_000);
  });
});
