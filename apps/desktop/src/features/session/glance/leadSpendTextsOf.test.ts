import { describe, expect, it } from 'vitest';
import { leadSpendTextsOf } from './leadSpendTextsOf';

const SPLIT = { ownUsd: 3.9, runUsd: 10.04, hasHelpers: true, isForRequest: false };

describe('leadSpendTextsOf', () => {
  it('labels the Lead spend and the run total apart, then says a high share', () => {
    expect(leadSpendTextsOf({ spend: SPLIT, isLead: true })).toEqual({
      spend: 'Lead $3.90',
      spendTotal: 'Run total $10.04',
      share: { text: 'Lead used 39% of this run', isOverMark: true },
    });
  });

  it('says this request, not this run, when the spend counts from the last message', () => {
    expect(
      leadSpendTextsOf({
        spend: { ownUsd: 3.88, runUsd: 6.4, hasHelpers: true, isForRequest: true },
        isLead: true,
      }),
    ).toEqual({
      spend: 'Lead $3.88 this request',
      spendTotal: 'Run total $6.40 this request',
      share: { text: 'Lead used 61% of this request', isOverMark: true },
    });
  });

  it('names a low share without a flag', () => {
    expect(
      leadSpendTextsOf({
        spend: { ownUsd: 1.8, runUsd: 10, hasHelpers: true, isForRequest: false },
        isLead: true,
      }).share,
    ).toEqual({ text: 'Lead share 18%', isOverMark: false });
  });

  it('says one figure for a Lead that has no helpers', () => {
    expect(
      leadSpendTextsOf({
        spend: { ownUsd: 3.9, runUsd: 3.9, hasHelpers: false, isForRequest: false },
        isLead: true,
      }),
    ).toEqual({ spend: '$3.90', spendTotal: null, share: null });
  });

  it('says one figure, helpers included, for an agent that is not a Lead', () => {
    expect(leadSpendTextsOf({ spend: SPLIT, isLead: false })).toEqual({
      spend: '$10.04',
      spendTotal: null,
      share: null,
    });
  });

  it('keeps the run total when the Lead itself has spent less than a cent', () => {
    expect(
      leadSpendTextsOf({
        spend: { ownUsd: 0, runUsd: 0.5, hasHelpers: true, isForRequest: false },
        isLead: true,
      }),
    ).toEqual({
      spend: null,
      spendTotal: 'Run total $0.50',
      share: { text: 'Lead share 0%', isOverMark: false },
    });
  });

  it('says no share while the run total is under a cent', () => {
    expect(
      leadSpendTextsOf({
        spend: { ownUsd: 0.001, runUsd: 0.002, hasHelpers: true, isForRequest: false },
        isLead: true,
      }),
    ).toEqual({ spend: null, spendTotal: null, share: null });
  });
});
