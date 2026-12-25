import { describe, expect, it } from 'vitest';
import { plainText } from './plainText';

describe('plainText', () => {
  it('strips a double underscore at word edges', () => {
    expect(plainText({ text: '__Fix__ the thing' })).toBe('Fix the thing');
  });

  it('strips backticks and strikethrough markers', () => {
    expect(plainText({ text: '`ledger-core` ~~old~~' })).toBe('ledger-core old');
  });
});
