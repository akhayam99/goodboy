// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { planStepMarksOf } from './planStepMarksOf';

const KEEP = { id: '1', title: 'Store the event id', instructions: 'Add a unique key' };
const CHECK = { id: '2', title: 'Check the ledger', instructions: 'Read ledger-core' };
const TEST = { id: '3', title: 'Test two at the same moment', instructions: 'Send both at once' };

describe('planStepMarksOf', () => {
  it('leaves a step that stayed as it was without a mark', () => {
    expect(planStepMarksOf({ steps: [KEEP, CHECK], before: [KEEP, CHECK] })).toEqual([null, null]);
  });

  it('marks a step that the version before did not have', () => {
    expect(planStepMarksOf({ steps: [KEEP, CHECK, TEST], before: [KEEP, CHECK] })).toEqual([
      null,
      null,
      'New',
    ]);
  });

  it('marks a step with new instructions, or a new title in the same place', () => {
    const steps = [
      { ...KEEP, instructions: 'Add a unique key and an index' },
      { ...CHECK, title: 'Check both ledgers' },
    ];
    expect(planStepMarksOf({ steps, before: [KEEP, CHECK] })).toEqual(['Changed', 'Changed']);
  });

  it('marks only the step put in the middle, not the ones it moved down', () => {
    const steps = [KEEP, { ...TEST, id: '2' }, { ...CHECK, id: '3' }];
    expect(planStepMarksOf({ steps, before: [KEEP, CHECK] })).toEqual([null, 'New', null]);
  });
});
