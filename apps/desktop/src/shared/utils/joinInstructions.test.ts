import { describe, expect, it } from 'vitest';
import { joinInstructions } from './joinInstructions';

describe('joining the old rules to the instructions', () => {
  it('drops a rule only when the same line is there', () => {
    expect(
      joinInstructions({
        guidance: 'Use pnpm.\nAsk first.',
        workingRules: ' Ask first. \nKeep it small.',
      }),
    ).toBe('Use pnpm.\nAsk first.\n\nKeep it small.');
  });

  it('keeps a rule that is part of a longer sentence', () => {
    const fridays = 'Ask before touching migrations only on Fridays.';
    const ask = 'Ask before touching migrations';

    expect(joinInstructions({ guidance: fridays, workingRules: ask })).toBe(`${fridays}\n\n${ask}`);
  });

  it('is one text when either is empty or both are the same', () => {
    expect(joinInstructions({ guidance: '', workingRules: 'Ask first.' })).toBe('Ask first.');
    expect(joinInstructions({ guidance: 'Ask first.', workingRules: null })).toBe('Ask first.');
    expect(joinInstructions({ guidance: 'Ask first.', workingRules: 'Ask first.' })).toBe(
      'Ask first.',
    );
  });
});
