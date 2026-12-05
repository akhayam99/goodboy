// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aWorkflowRun, anAgent } from '@goodboy/types/testing';
import type { RowState } from '../../../workTreeModel/rowState';
import { stuckActionOf } from './stuckActionOf';

const RUN = aWorkflowRun();

const BLOCKED = anAgent({ status: 'blocked', workflowRunId: RUN.id });

const NOT_FINISHED: RowState = {
  phase: 'waiting',
  reason: { kind: 'notFinished' },
  ask: null,
};

const WAITING: RowState = {
  phase: 'waiting',
  reason: { kind: 'stepBlocked', stepLabel: '1' },
  ask: null,
};

describe('stuckActionOf', () => {
  it('offers Skip and go on on a blocked step of an open run', () => {
    expect(stuckActionOf({ agent: BLOCKED, state: WAITING, run: RUN })).not.toBeNull();
  });

  it('offers Keep working on a step that did not finish in an open run', () => {
    expect(stuckActionOf({ agent: BLOCKED, state: NOT_FINISHED, run: RUN })).not.toBeNull();
  });

  it('offers nothing on a blocked step of a closed run', () => {
    const run = aWorkflowRun({ orchestrationStop: { kind: 'closed', message: 'Done' } });

    expect(stuckActionOf({ agent: BLOCKED, state: WAITING, run })).toBeNull();
    expect(stuckActionOf({ agent: BLOCKED, state: NOT_FINISHED, run })).toBeNull();
  });
});
