import { describe, expect, it } from 'vitest';
import { sumSpendOf } from '../../mail/work/sumSpendOf';
import { lookSpendLineOf } from './lookSpendLineOf';
import { shortLookLabelOf } from './shortLookLabelOf';

describe('lookSpendLineOf', () => {
  it('shows money, or the tokens when there is no price', () => {
    expect(lookSpendLineOf({ spend: { usd: 0.03, tokens: 9000 } })).toBe('$0.03');
    expect(lookSpendLineOf({ spend: { usd: null, tokens: 9000 } })).toMatch(/tokens$/);
  });

  it('says nothing when nothing was told, never zero', () => {
    expect(lookSpendLineOf({ spend: { usd: null, tokens: null } })).toBeNull();
    expect(lookSpendLineOf({ spend: { usd: 0, tokens: 0 } })).toBeNull();
  });

  it('says nothing when one call out of two told nothing', () => {
    const spends = [
      { usd: 0.03, tokens: 9000 },
      { usd: null, tokens: null },
    ];

    expect(lookSpendLineOf({ spend: sumSpendOf({ spends }) })).toBeNull();
  });
});

describe('shortLookLabelOf', () => {
  it('cuts a long name, and leaves a short one', () => {
    expect(shortLookLabelOf({ label: '#bugs' })).toBe('#bugs');
    expect(
      shortLookLabelOf({ label: '#settlement-export-and-reconciliation' }).length,
    ).toBeLessThanOrEqual(28);
  });
});
