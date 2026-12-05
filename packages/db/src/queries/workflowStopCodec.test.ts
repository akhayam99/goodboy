import { describe, expect, it } from 'vitest';
import type { WorkflowOrchestrationStop } from '@goodboy/types';
import { stopKindColumnOf, storedStopOf } from './workflowStopCodec';

const OPERATOR: WorkflowOrchestrationStop = { kind: 'operator', message: 'You stopped this run.' };

describe('workflow stop columns', () => {
  it('stores a stop that turned auto run off under a kind of its own', () => {
    expect(stopKindColumnOf({ stop: { ...OPERATOR, wasAutoRun: true } })).toBe('operator:auto-run');
  });

  it('keeps a plain operator stop plain, so a saved row reads as before', () => {
    expect(stopKindColumnOf({ stop: OPERATOR })).toBe('operator');
    expect(storedStopOf({ message: OPERATOR.message, kind: 'operator' })).toEqual(OPERATOR);
  });

  it('reads a stop that turned auto run off back as an operator stop Continue can lift', () => {
    expect(storedStopOf({ message: 'You stopped this run.', kind: 'operator:auto-run' })).toEqual({
      ...OPERATOR,
      wasAutoRun: true,
    });
  });

  it('writes the column default for no stop', () => {
    expect(stopKindColumnOf({ stop: null })).toBe('failure');
  });

  it('reads a kind the app no longer writes as a closed run, never as a failure to retry', () => {
    expect(storedStopOf({ message: null, kind: 'retired' })).toEqual({
      kind: 'closed',
      message: '',
    });
    expect(storedStopOf({ message: 'The planner failed', kind: 'retired' })).toEqual({
      kind: 'closed',
      message: 'The planner failed',
    });
  });

  it('reads a saved run with the note message, whatever error the row kept', () => {
    expect(storedStopOf({ message: 'The planner failed', kind: 'saved' })).toEqual({
      kind: 'saved',
      message: 'Saved as a note',
    });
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
