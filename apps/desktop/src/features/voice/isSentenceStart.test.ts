import { describe, expect, it } from 'vitest';
import { isSentenceStart } from './isSentenceStart';

describe('isSentenceStart', () => {
  it.each(['', 'Done. ', 'Done.\n', 'Look: ("', '  ', 'And then\u2026 \u201c'])(
    'is one after %j',
    (before) => {
      expect(isSentenceStart({ before })).toBe(true);
    },
  );

  it.each(['Ask ', 'Ask (', 'Ask, '])('is none after %j', (before) => {
    expect(isSentenceStart({ before })).toBe(false);
  });
});
