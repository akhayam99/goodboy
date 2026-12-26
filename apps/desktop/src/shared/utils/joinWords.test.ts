// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { joinWords } from './joinWords';

describe('joinWords', () => {
  it('reads like a sentence for one, two and three words', () => {
    expect(joinWords({ words: [] })).toBe('');
    expect(joinWords({ words: ['ledger-core'] })).toBe('ledger-core');
    expect(joinWords({ words: ['ledger-core', 'notify-relay'] })).toBe(
      'ledger-core and notify-relay',
    );
    expect(joinWords({ words: ['payments-api', 'ledger-core', 'notify-relay'] })).toBe(
      'payments-api, ledger-core and notify-relay',
    );
  });
});
