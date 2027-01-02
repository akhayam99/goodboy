import { describe, expect, it } from 'vitest';
import { oneLine } from './oneLine';

describe('oneLine', () => {
  it('collapses whitespace into one line', () => {
    expect(oneLine({ text: 'fix  ledger-core\n  retry ' })).toBe('fix ledger-core retry');
  });

  it('cuts at max with an ellipsis when max is given', () => {
    expect(oneLine({ text: 'payments-api outage', max: 8 })).toBe('payments...');
  });

  it('keeps the first word of the end when the cut falls between two words', () => {
    const text = 'the merge of ledger-core to main is not permitted';
    expect(oneLine({ text, max: 30, tail: 13 })).toBe('the merge of ... not permitted');
  });

  it('drops a piece of a word at the start of the end', () => {
    const text = 'the merge of ledger-core to main is not permitted';
    expect(oneLine({ text, max: 30, tail: 12 })).toBe('the merge of ... permitted');
  });
});
