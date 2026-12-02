import { describe, expect, it } from 'vitest';
import type { WorkflowOrchestrationStop } from '@goodboy/types';
import { RETIRED_RUN_MESSAGE } from './retire-open-workflow-runs';
import { stopKindColumnOf, storedStopOf, withAutoRunFlag } from './workflowStopCodec';

const OPERATOR: WorkflowOrchestrationStop = { kind: 'operator', message: 'You stopped this run.' };

describe('workflow stop columns', () => {
  it('stores a stop that turned auto run off under a kind of its own', () => {
    expect(stopKindColumnOf({ stop: { ...OPERATOR, wasAutoRun: true } })).toBe('operator:auto-run');
  });

  it('keeps a plain operator stop plain, so a saved row reads as before', () => {
    expect(stopKindColumnOf({ stop: OPERATOR })).toBe('operator');
    expect(withAutoRunFlag({ stop: OPERATOR })).toEqual(OPERATOR);
  });

  it('writes the column default for no stop', () => {
    expect(stopKindColumnOf({ stop: null })).toBe('failure');
  });

  it('reads a retired run as retired with the retired message, whatever error the row kept', () => {
    const expected = { kind: 'retired', message: RETIRED_RUN_MESSAGE };

    expect(storedStopOf({ message: null, kind: 'retired' })).toEqual(expected);
    expect(storedStopOf({ message: 'The planner failed', kind: 'retired' })).toEqual(expected);
  });

  it('reads no stop for a row with no message and any other kind', () => {
    expect(storedStopOf({ message: null, kind: 'failure' })).toBeNull();
    expect(storedStopOf({ message: '', kind: 'closed' })).toBeNull();
  });

  it('reads the stop a row stores', () => {
    expect(storedStopOf({ message: 'Closed by you', kind: 'closed' })).toEqual({
      kind: 'closed',
      message: 'Closed by you',
    });
  });
});
