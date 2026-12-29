import { describe, expect, it } from 'vitest';
import { ownWordsOf } from './ownWordsOf';

describe('ownWordsOf', () => {
  it('leads with the words of the person, not with what they quote', () => {
    const text = '> From here the project stays on one branch.\n> Try again.\n\nOpen all four now';

    expect(ownWordsOf({ text }).trim()).toBe('Open all four now');
  });

  it('keeps the quote when it is all there is, without its mark', () => {
    expect(ownWordsOf({ text: '> Retry the refund' })).toBe('Retry the refund');
  });

  it('leaves a message with no quote alone', () => {
    expect(ownWordsOf({ text: 'Is 3 > 2 here?' })).toBe('Is 3 > 2 here?');
  });
});
