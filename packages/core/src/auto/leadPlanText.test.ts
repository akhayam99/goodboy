import { describe, expect, it } from 'vitest';
import { LEAD_PLAN_NONE_TEXT, leadPlanDroppedOf } from './leadPlanText';

describe('LEAD_PLAN_NONE_TEXT', () => {
  it('counts code and its tests in one area as one job, which takes no plan', () => {
    expect(LEAD_PLAN_NONE_TEXT).toContain('three or more jobs in order');
    expect(LEAD_PLAN_NONE_TEXT).toContain('Code and its tests in one area are one job');
  });

  it('starts no writer when the user wants the plan before anything changes', () => {
    expect(LEAD_PLAN_NONE_TEXT).toContain(
      'send the plan alone and start no writer until they approve it',
    );
  });
});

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
