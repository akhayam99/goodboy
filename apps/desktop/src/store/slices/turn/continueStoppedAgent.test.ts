import { describe, expect, it, vi } from 'vitest';
import type { Agent } from '@goodboy/types';
import { brandId, type StepId } from '@goodboy/types';
import { aSession, aWorkflowRun, anAgent } from '@goodboy/types/testing';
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
};

const buildGet = ({ agents, views }: BuildParams) => {
  const sendTurn = vi.fn<AppStore['sendTurn']>(async () => ({ blockedOverBudget: false }));
  const continueSpy = vi.fn<AppStore['continueStoppedAgent']>(async () => undefined);
  const store = {
    sessionPhaseRuns: { [FIXTURE_SESSION]: agents },
    autoTreeViews: { [FIXTURE_SESSION]: views },
    sendTurn,
    continueStoppedAgent: continueSpy,
  } satisfies Pick<
    AppStore,
    'sessionPhaseRuns' | 'autoTreeViews' | 'sendTurn' | 'continueStoppedAgent'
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

    await continueStoppedAgent(
      useAppStore.setState,
      get,
    )({ sessionId: FIXTURE_SESSION, agentId: CHILD_AGENT.id });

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

    await continueStoppedAgent(
      useAppStore.setState,
      get,
    )({ sessionId: FIXTURE_SESSION, agentId: CHILD_AGENT.id });

    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        agentId: FIXTURE_ROOT,
        content: 'Continue the agent that stopped from where it left off.',
      }),
    );
  });

  it('keeps the plain continue for an agent outside any Auto tree', async () => {
    const { get, sendTurn } = buildGet({ agents: [PLAIN_AGENT], views: [] });

    await continueStoppedAgent(
      useAppStore.setState,
      get,
    )({ sessionId: FIXTURE_SESSION, agentId: PLAIN_AGENT.id });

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

describe('continueStoppedAgent on a run you stopped', () => {
  const run = aWorkflowRun({
    autoRun: false,
    orchestrationStop: { kind: 'operator', message: 'You stopped this run.' },
  });
  const stepAgent = anAgent({
    status: 'stopped',
    stoppedBy: 'you',
    stepId: brandId<StepId>({ value: 'step-implement' }),
    workflowRunId: run.id,
  });

  type StopParams = {
    readonly sendTurn: AppStore['sendTurn'];
    readonly wasAutoRun?: boolean;
  };

  const continueStep = ({ sendTurn, wasAutoRun = false }: StopParams) => {
    const stoppedRun = wasAutoRun
      ? {
          ...run,
          orchestrationStop: {
            kind: 'operator' as const,
            message: 'You stopped this run.',
            wasAutoRun: true,
          },
        }
      : run;
    useAppStore.setState({
      sessions: [aSession({ id: FIXTURE_SESSION, workflowRuns: [stoppedRun] })],
    });
    const setWorkflowRunAutoRun = vi.fn<AppStore['setWorkflowRunAutoRun']>(async () => undefined);
    const get = () => ({
      ...useAppStore.getState(),
      sessionPhaseRuns: { [FIXTURE_SESSION]: [stepAgent] },
      autoTreeViews: {},
      sendTurn,
      setWorkflowRunAutoRun,
    });
    const continuing = continueStoppedAgent(
      useAppStore.setState,
      get,
    )({ sessionId: FIXTURE_SESSION, agentId: stepAgent.id });
    return { continuing, setWorkflowRunAutoRun };
  };

  const stopOf = () =>
    useAppStore.getState().sessions.find((session) => session.id === FIXTURE_SESSION)
      ?.workflowRuns[0]?.orchestrationStop?.kind;

  it('keeps the run stopped when Continue is refused', async () => {
    const { continuing, setWorkflowRunAutoRun } = continueStep({
      sendTurn: vi.fn(async () => ({ blockedOverBudget: true })),
    });

    await expect(continuing).rejects.toThrow('over its limit');

    expect(stopOf()).toBe('operator');
    expect(setWorkflowRunAutoRun).not.toHaveBeenCalled();
  });

  it('turns the run back on its own once the step started, when Stop run turned it off', async () => {
    const { continuing, setWorkflowRunAutoRun } = continueStep({
      wasAutoRun: true,
      sendTurn: vi.fn(async ({ onStarted }) => {
        onStarted?.();
        return { blockedOverBudget: false };
      }),
    });

    await continuing;

    expect(setWorkflowRunAutoRun).toHaveBeenCalledWith(FIXTURE_SESSION, run.id, true);
  });
});

describe('continueStoppedAgent on a workflow step', () => {
  it('repeats the step-done instruction so the resumed turn can still close the step', async () => {
    const stepAgent = anAgent({
      status: 'stopped',
      stoppedBy: 'you',
      stepId: brandId<StepId>({ value: 'step-scout' }),
      workflowRunId: aWorkflowRun().id,
    });
    const { get, sendTurn } = buildGet({ agents: [stepAgent], views: [] });

    await continueStoppedAgent(
      useAppStore.setState,
      get,
    )({ sessionId: FIXTURE_SESSION, agentId: stepAgent.id });

    const content = sendTurn.mock.calls[0]?.[0].content ?? '';
    expect(content).toContain('Continue from where you stopped.');
    expect(content).toContain(`<<step-done id="${stepAgent.id}">>`);
  });
});

describe('continueStoppedAgent on a read only run', () => {
  const STOPS = [
    {
      kind: 'retired' as const,
      message: 'Older runs are read only now. Start a new run with the Lead.',
    },
    { kind: 'closed' as const, message: 'Closed by you' },
  ];
  const STATUSES = ['blocked', 'failed', 'stopped'] as const;
  const CASES = STOPS.flatMap((stop) => STATUSES.map((status) => ({ stop, status })));

  type SeedParams = {
    readonly stop: (typeof STOPS)[number];
    readonly status: (typeof STATUSES)[number];
    readonly stoppedBy: 'you' | 'app';
  };

  const seedRun = ({ stop, status, stoppedBy }: SeedParams) => {
    const run = aWorkflowRun({ orchestrationStop: stop });
    const stepAgent = anAgent({
      status,
      stoppedBy,
      stepId: brandId<StepId>({ value: 'step-reconcile' }),
      workflowRunId: run.id,
    });
    useAppStore.setState({
      sessions: [aSession({ id: FIXTURE_SESSION, workflowRuns: [run] })],
    });
    const built = buildGet({ agents: [stepAgent], views: [] });
    const get = () => ({ ...built.get(), sessions: useAppStore.getState().sessions });
    return { stepAgent, get, sendTurn: built.sendTurn, continueSpy: built.continueSpy };
  };

  it.each(CASES)(
    'refuses a $status step of a $stop.kind run and sends no turn',
    async ({ stop, status }) => {
      const { stepAgent, get, sendTurn } = seedRun({ stop, status, stoppedBy: 'you' });

      await expect(
        continueStoppedAgent(
          useAppStore.setState,
          get,
        )({ sessionId: FIXTURE_SESSION, agentId: stepAgent.id }),
      ).rejects.toThrow('This run is read only');

      expect(sendTurn).not.toHaveBeenCalled();
    },
  );

  it('skips a step of a retired run when every stopped agent resumes', async () => {
    const { get, continueSpy } = seedRun({ stop: STOPS[0]!, status: 'stopped', stoppedBy: 'app' });

    const count = await resumeStoppedAgents(get)({ sessionId: FIXTURE_SESSION });

    expect(count).toBe(0);
    expect(continueSpy).not.toHaveBeenCalled();
  });
});
