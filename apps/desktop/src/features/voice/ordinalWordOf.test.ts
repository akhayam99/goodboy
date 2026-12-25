import { describe, expect, it } from 'vitest';
import { ordinalOf } from '../commands/resolve/ordinalOf';
import { ordinalWordOf } from './ordinalWordOf';

describe('the word shown beside numbered choices', () => {
  it.each(['it', 'en', 'es', 'fr', 'de', null])(
    'picks the first choice when said in %s',
    (language) => {
      expect(ordinalOf({ spoken: ordinalWordOf({ language }) })).toBe(1);
    },
  );

  it('is in the language of the phrase', () => {
    expect(ordinalWordOf({ language: 'it' })).toBe('prima');
    expect(ordinalWordOf({ language: 'en' })).toBe('first');
  });
});
