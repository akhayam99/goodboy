import { describe, expect, it } from 'vitest';
import { holdsConfirmVerb } from '../commands/holdsConfirmVerb';
import { isStrictConfirm } from '../commands/isStrictConfirm';
import { wordToSayOf } from './wordToSayOf';

const strict = { verb: 'Merge', isStrict: true } as const;

describe('the one word to say', () => {
  it.each([
    ['it', 'sì'],
    ['en', 'yes'],
    ['es', 'sí'],
    ['fr', 'oui'],
    ['de', 'ja'],
    [null, 'yes'],
  ])('is a yes in %s while the person holds the key', (language, word) => {
    expect(wordToSayOf({ ...strict, language, isListening: false })).toBe(word);
  });

  it('is the verb of the button while the microphone is open', () => {
    expect(wordToSayOf({ ...strict, language: 'it', isListening: true })).toBe('mergia');
    expect(wordToSayOf({ ...strict, language: 'en', isListening: true })).toBe('merge');
  });

  it('stays a yes for a step that is not strict', () => {
    expect(
      wordToSayOf({ verb: 'Stop and run', isStrict: false, language: 'it', isListening: true }),
    ).toBe('sì');
  });

  it.each(
    ['it', 'en', 'es', 'fr', 'de'].flatMap((language) =>
      ['Merge', 'Push', 'Delete transcript', 'Send', 'Allow', 'Start', 'Force stop', 'Raise'].map(
        (verb) => [language, verb] as const,
      ),
    ),
  )('confirms the step when it is said, in %s for %s', (language, verb) => {
    const open = wordToSayOf({ verb, language, isStrict: true, isListening: true });
    expect(isStrictConfirm({ text: open, verb })).toBe(true);
    expect(holdsConfirmVerb({ text: open, verb })).toBe(true);
    const held = wordToSayOf({ verb, language, isStrict: true, isListening: false });
    expect(isStrictConfirm({ text: held, verb })).toBe(true);
  });
});
