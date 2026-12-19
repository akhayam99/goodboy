import { describe, expect, it } from 'vitest';
import { leadPlanDroppedOf } from './leadPlanText';

describe('leadPlanDroppedOf', () => {
  it('reads each dropped step under its heading', () => {
    const sourceText = [
      '## Steps',
      '- 1 Fix the ledger',
      '## Dropped',
      '- 2 Retire the export: the user no longer wants it',
      '- 3a Notify relay: covered by step 1: same change',
      'a line that is not a step',
    ].join('\n');

    expect(leadPlanDroppedOf({ sourceText })).toEqual([
      { id: '2', title: 'Retire the export', reason: 'the user no longer wants it' },
      { id: '3a', title: 'Notify relay', reason: 'covered by step 1: same change' },
    ]);
  });

  it('reads nothing when the plan has no dropped heading', () => {
    expect(leadPlanDroppedOf({ sourceText: '## Steps\n- 1 Fix the ledger' })).toEqual([]);
  });

  it('splits a long line of separators at the first one', () => {
    const line = `- 1 Title${': a'.repeat(50_000)}`;

    expect(leadPlanDroppedOf({ sourceText: `## Dropped\n${line}` })).toEqual([
      { id: '1', title: 'Title', reason: `a${': a'.repeat(49_999)}` },
    ]);
  });
});
