import { describe, expect, it } from 'vitest';
import { replyLanguageOf } from './replyLanguageOf';

describe('the language a reply is written in', () => {
  it('follows a phrase of five words or more in its own language', () => {
    expect(
      replyLanguageOf({
        said: 'update the main branch of payments-api',
        language: 'en',
        recent: ['it', 'it', 'it', 'it'],
      }),
    ).toBe('en');
  });

  it('follows the language of most of the last six phrases for a shorter one', () => {
    expect(
      replyLanguageOf({
        said: "Let's go",
        language: 'en',
        recent: ['it', 'en', 'it', 'it', 'en', 'it'],
      }),
    ).toBe('it');
  });

  it('counts only the six newest phrases', () => {
    expect(
      replyLanguageOf({
        said: 'ok',
        language: 'it',
        recent: ['en', 'en', 'en', 'en', 'it', 'it', 'it', 'it', 'it'],
      }),
    ).toBe('en');
  });

  it('keeps the language of the phrase on a tie and with no history', () => {
    expect(replyLanguageOf({ said: 'ok', language: 'en', recent: ['it', 'en'] })).toBe('en');
    expect(replyLanguageOf({ said: 'ok', language: 'it', recent: [] })).toBe('it');
  });

  it('falls back to the history when the phrase has no language, and to nothing without both', () => {
    expect(replyLanguageOf({ said: 'ok', language: null, recent: ['it', 'it', 'en'] })).toBe('it');
    expect(replyLanguageOf({ said: 'ok', language: null, recent: [] })).toBeNull();
  });
});
