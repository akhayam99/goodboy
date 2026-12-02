// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { clearActionLedger } from './actionLedger';
import { clearRateSlots } from './actionLimits';
import { expectedActionIdOf } from './actionIds';
import {
  AGENT,
  RUN,
  SESSION,
  WORKSPACE,
  buildTestStore,
  type TestStore,
} from './testing/decideTestKit';
import { executeDecideAction } from './executeDecideAction';
import { clearLimitUndos } from './limitUndos';
import { clearSendSequences } from './sendSequence';
import { parseDecideAction } from './parseDecideAction';
import { resetDecideScope } from './phoneScope';

type Fields = Readonly<Record<string, unknown>>;

type RunParams = {
  readonly kit: TestStore;
  readonly kind: 'continueRun' | 'continueAgent';
  readonly fields: Fields;
};

const run = ({ kit, kind, fields }: RunParams) => {
  const action = parseDecideAction({
    raw: {
      kind,
      actionId: 'placeholder',
      workspaceId: WORKSPACE,
      sessionId: SESSION,
      ...fields,
    },
  });
  if (action === null) {
    throw new Error(`test action ${kind} did not parse`);
  }
  return executeDecideAction({
    action: { ...action, actionId: expectedActionIdOf({ action }) },
    phoneId: 'phone-1',
    getStore: () => kit.store,
    ports: kit.ports,
  });
};

const STOPS = [
  { kind: 'retired', message: 'Older runs are read only now. Start a new run with the Lead.' },
  { kind: 'closed', message: 'Closed by you' },
] as const;

const STATUSES = ['blocked', 'failed', 'stopped'] as const;

const CASES = STOPS.flatMap((stop) => STATUSES.map((status) => ({ stop, status })));

beforeEach(() => {
  clearActionLedger();
  clearRateSlots();
  clearLimitUndos();
  clearSendSequences();
  resetDecideScope();
});

describe.each(CASES)('a $stop.kind run with a $status step', ({ stop, status }) => {
  const stateOf = (): Record<string, unknown> => ({
    sessions: [
      {
        id: SESSION,
        workspaceId: WORKSPACE,
        workflowRuns: [{ id: RUN, workflowId: 'wf-1', orchestrationStop: stop }],
      },
    ],
    agentTurnState: {},
    sessionPhaseRuns: { [SESSION]: [{ id: AGENT, status, workflowRunId: RUN }] },
  });

  it('refuses Continue run from the phone and starts nothing', async () => {
    const kit = buildTestStore({ state: stateOf() });

    const outcome = await run({
      kit,
      kind: 'continueRun',
      fields: { runId: RUN, seenState: 'stopped' },
    });

    expect(outcome.refusal?.code).toBe('invalid-request');
    expect(outcome.refusal?.message).toContain('read only');
    expect(kit.actions.continueWorkflowRun).not.toHaveBeenCalled();
  });

  it('refuses Continue agent from the phone and starts nothing', async () => {
    const kit = buildTestStore({ state: stateOf() });

    const outcome = await run({
      kit,
      kind: 'continueAgent',
      fields: { agentId: AGENT, seenState: 'stopped' },
    });

    expect(outcome.refusal?.code).toBe('invalid-request');
    expect(outcome.refusal?.message).toContain('read only');
    expect(kit.actions.continueStoppedAgent).not.toHaveBeenCalled();
  });
});
