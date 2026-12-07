import { describe, expect, it, vi } from 'vitest';
import { brandId, type Agent, type StepId, type WorkflowRunId } from '@goodboy/types';
import { aSession, aWorkflowRun, anAgent } from '@goodboy/types/testing';
import { READ_ONLY_RUN_MESSAGE } from '../../../features/workflows/orchestratorCopy';
import { useAppStore, type AppStore } from '../../store';
import {
  FIXTURE_ROOT,
  FIXTURE_SESSION,
  aDelegation,
  aView,
} from '../../../features/auto/testing/autoViewFixtures';
import type { AutoTreeView } from '../auto-view/state';
import { continueStoppedAgent } from './continueStoppedAgent';
import { resumeStoppedAgents } from './resumeStoppedAgents';

const CHILD = aDelegation({
  key: 'implementer',
  role: 'implementer',
  state: 'settled',
  outcome: 'stopped',
});

const ROOT_AGENT = anAgent({ id: FIXTURE_ROOT, kind: 'auto', status: 'running' });
const CHILD_AGENT = anAgent({
  id: CHILD.childAgentId,
  kind: 'implementer',
  status: 'stopped',
  stoppedBy: 'app',
  parentAgentId: FIXTURE_ROOT,
});
const PLAIN_AGENT = anAgent({ status: 'stopped', stoppedBy: 'you' });

type BuildParams = {
  readonly agents: ReadonlyArray<Agent>;
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly sessions?: AppStore['sessions'];
};

const buildGet = ({ agents, views, sessions = [] }: BuildParams) => {
  const sendTurn = vi.fn<AppStore['sendTurn']>(async () => ({ blockedOverBudget: false }));
  const continueSpy = vi.fn<AppStore['continueStoppedAgent']>(async () => undefined);
  const store = {
    sessions,
    sessionPhaseRuns: { [FIXTURE_SESSION]: agents },
    autoTreeViews: { [FIXTURE_SESSION]: views },
    sendTurn,
    continueStoppedAgent: continueSpy,
  } satisfies Pick<
    AppStore,
    'sessions' | 'sessionPhaseRuns' | 'autoTreeViews' | 'sendTurn' | 'continueStoppedAgent'
  >;
  const get = () => ({ ...useAppStore.getState(), ...store });
  return { get, sendTurn, continueSpy };
};

describe('continueStoppedAgent on an Auto child', () => {
  it('asks Auto to continue the same child and never sends it a plain turn', async () => {
    const { get, sendTurn } = buildGet({
      agents: [ROOT_AGENT, CHILD_AGENT],
      views: [aView({ phase: 'stopped', delegations: [CHILD] })],
    });

    await continueStoppedAgent(get)({ sessionId: FIXTURE_SESSION, agentId: CHILD_AGENT.id });

    expect(sendTurn).toHaveBeenCalledOnce();
    expect(sendTurn).toHaveBeenCalledWith({
      sessionId: FIXTURE_SESSION,
      agentId: FIXTURE_ROOT,
      content: `Continue the Implementer that stopped (delegation ${CHILD.id}) from where it left off: work for implementer`,
      origin: 'operator',
      rowOrigin: 'continue',
    });
  });

  it('still reaches Auto through the parent when the tree view has not loaded', async () => {
    const { get, sendTurn } = buildGet({ agents: [ROOT_AGENT, CHILD_AGENT], views: [] });

    await continueStoppedAgent(get)({ sessionId: FIXTURE_SESSION, agentId: CHILD_AGENT.id });

    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        agentId: FIXTURE_ROOT,
        content: 'Continue the agent that stopped from where it left off.',
      }),
    );
  });

  it('keeps the plain continue for an agent outside any Auto tree', async () => {
    const { get, sendTurn } = buildGet({ agents: [PLAIN_AGENT], views: [] });

    await continueStoppedAgent(get)({ sessionId: FIXTURE_SESSION, agentId: PLAIN_AGENT.id });

    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        agentId: PLAIN_AGENT.id,
        content: 'Continue from where you stopped.',
      }),
    );
  });
});

describe('resumeStoppedAgents after a restart', () => {
  it('starts no turn for an Auto child the restart stopped', async () => {
    const { get, continueSpy } = buildGet({
      agents: [ROOT_AGENT, CHILD_AGENT],
      views: [aView({ phase: 'stopped', delegations: [CHILD] })],
    });

    const count = await resumeStoppedAgents(get)({ sessionId: FIXTURE_SESSION });

    expect(count).toBe(0);
    expect(continueSpy).not.toHaveBeenCalled();
  });
});

const OLDER_RUN = brandId<WorkflowRunId>({ value: 'run-ledger-older' });
const OLDER_STEP = brandId<StepId>({ value: 'step-review' });

describe('continueStoppedAgent on a step of an older run', () => {
  it('refuses a step whose run was dropped and sends no turn', async () => {
    const step = anAgent({ status: 'stopped', stoppedBy: 'you', stepId: OLDER_STEP });
    const { get, sendTurn } = buildGet({ agents: [step], views: [] });

    await expect(
      continueStoppedAgent(get)({ sessionId: FIXTURE_SESSION, agentId: step.id }),
    ).rejects.toThrow(READ_ONLY_RUN_MESSAGE);
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('refuses a step of a run saved as a note and sends no turn', async () => {
    const step = anAgent({
      status: 'stopped',
      stoppedBy: 'you',
      stepId: OLDER_STEP,
      workflowRunId: OLDER_RUN,
    });
    const { get, sendTurn } = buildGet({
      agents: [step],
      views: [],
      sessions: [
        aSession({
          id: FIXTURE_SESSION,
          workflowRuns: [
            aWorkflowRun({
              id: OLDER_RUN,
              orchestrationStop: { kind: 'saved', message: 'Saved as a note' },
            }),
          ],
        }),
      ],
    });

    await expect(
      continueStoppedAgent(get)({ sessionId: FIXTURE_SESSION, agentId: step.id }),
    ).rejects.toThrow(READ_ONLY_RUN_MESSAGE);
    expect(sendTurn).not.toHaveBeenCalled();
  });
});
