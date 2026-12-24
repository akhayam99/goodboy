import { describe, expect, it } from 'vitest';
import { confirmHintOf } from './confirmHintOf';

const strict = { verb: 'Merge', isSpoken: true, isStrict: true } as const;

describe('the hint under a step that waits', () => {
  it('offers yes or the verb while the person holds the key to talk', () => {
    expect(confirmHintOf({ ...strict, isListening: false, refusedWord: null })).toBe(
      'Say yes or “merge”, or press Enter. Esc cancels.',
    );
  });

  it('asks for the verb alone while the microphone is open', () => {
    expect(confirmHintOf({ ...strict, isListening: true, refusedWord: null })).toBe(
      'Say “merge” or press Enter. Esc cancels.',
    );
  });

  it('says which word did not confirm while the microphone is open', () => {
    expect(confirmHintOf({ ...strict, isListening: true, refusedWord: 'yes' })).toBe(
      "“yes” doesn't confirm this. Say “merge” or press Enter.",
    );
  });

  it('still takes yes for a step that is not irreversible', () => {
    expect(
      confirmHintOf({
        verb: 'Stop and run',
        isSpoken: true,
        isStrict: false,
        isListening: true,
        refusedWord: null,
      }),
    ).toBe('Say yes or press Enter. Esc cancels.');
  });

  it('names only the keys when voice control words are off', () => {
    expect(
      confirmHintOf({ ...strict, isSpoken: false, isListening: true, refusedWord: null }),
    ).toBe('Press Enter. Esc cancels.');
  });

  it('says when the start of the word was lost', () => {
    expect(
      confirmHintOf({ ...strict, isListening: false, refusedWord: 'merge', isCutOff: true }),
    ).toBe('The start of “merge” was cut off. Say it again or press Enter.');
  });
});
