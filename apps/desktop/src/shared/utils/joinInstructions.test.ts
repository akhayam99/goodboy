import { describe, expect, it } from 'vitest';
import { joinInstructions } from './joinInstructions';

describe('joining the old rules to the instructions', () => {
  it('keeps a rule that stands under another heading', () => {
    const ledger = 'For ledger-core:\nRun tests';
    const relay = 'For notify-relay:\nRun tests';

    expect(joinInstructions({ guidance: ledger, workingRules: relay })).toBe(
      `${ledger}\n\n${relay}`,
    );
    expect(joinInstructions({ guidance: ledger, workingRules: 'Run tests' })).toBe(
      `${ledger}\n\nRun tests`,
    );
  });

  it('keeps the longer text when it holds the other one whole', () => {
    const long = 'Use pnpm.\n\nAsk first.\nKeep it small.';

    expect(joinInstructions({ guidance: long, workingRules: 'Use pnpm. ' })).toBe(long);
    expect(joinInstructions({ guidance: 'Use pnpm.', workingRules: long })).toBe(long);
  });

  it('repeats a line rather than lose one', () => {
    expect(
      joinInstructions({
        guidance: 'Use pnpm.\nAsk first.',
        workingRules: 'Ask first.\nKeep it small.',
      }),
    ).toBe('Use pnpm.\nAsk first.\n\nAsk first.\nKeep it small.');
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
