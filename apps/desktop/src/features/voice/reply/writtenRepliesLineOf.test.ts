import { describe, expect, it } from 'vitest';
import { aReplyVoice } from '../testing/aReplyVoice';
import { writtenRepliesLineOf } from './writtenRepliesLineOf';

const VOICES = {
  isSupported: true,
  voices: [
    aReplyVoice({ language: 'it' }),
    aReplyVoice({ language: 'en' }),
    aReplyVoice({ language: 'fr', state: 'unpublished' }),
  ],
};

describe('writtenRepliesLineOf', () => {
  it('names a language with no voice once you speak it or pick it', () => {
    const line = 'Replies in French stay written.';

    expect(writtenRepliesLineOf({ voices: VOICES, spoken: ['fr'], choice: 'auto' })).toBe(line);
    expect(writtenRepliesLineOf({ voices: VOICES, spoken: [], choice: 'fr' })).toBe(line);
    expect(writtenRepliesLineOf({ voices: VOICES, spoken: ['fr'], choice: 'fr' })).toBe(line);
  });

  it('says nothing when every language in use has a voice', () => {
    expect(writtenRepliesLineOf({ voices: VOICES, spoken: ['en'], choice: 'it' })).toBeNull();
  });

  it('says nothing before the voices are read, or on a Mac that has none', () => {
    expect(writtenRepliesLineOf({ voices: null, spoken: ['fr'], choice: 'fr' })).toBeNull();
    expect(
      writtenRepliesLineOf({
        voices: { ...VOICES, isSupported: false },
        spoken: ['fr'],
        choice: 'fr',
      }),
    ).toBeNull();
  });
});
