// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Agent, IsoDateTime, TurnProviderOverride, TurnState } from '@goodboy/types';
import { aSession, aWorkflowRun, anAgent, nextProviderRunId } from '@goodboy/types/testing';
import type { SendTurnInput, SendTurnResult } from '../turn/types';
import { claimWorkflowTurn, resetWorkflowTurnBreaker } from '../turn/workflowTurnBreaker';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../storyHarness')).turnModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock({}));

const session = aSession();
const blockedAgent: Agent = anAgent({ sessionId: session.id, status: 'blocked' });

let useAppStore: StoryStore;
const sendTurn = vi.fn(async (input: SendTurnInput): Promise<SendTurnResult> => {
  input.onStarted?.();
  return { blockedOverBudget: false };
});

const STARTED_AT: IsoDateTime = JSON.parse('"2026-10-16T15:00:00.000Z"');

const LIVE_TURNS: Readonly<Record<'running' | 'starting', TurnState>> = {
  running: { kind: 'running', runId: nextProviderRunId(), startedAt: STARTED_AT },
  starting: { kind: 'starting', startedAt: STARTED_AT },
};

type SeedParams = {
  readonly agent: Agent;
  readonly turnKind?: 'running' | 'starting';
};

const seed = ({ agent, turnKind }: SeedParams): void => {
  useAppStore.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [agent] },
    agentTurnState: turnKind === undefined ? {} : { [agent.id]: LIVE_TURNS[turnKind] },
    sendTurn,
  });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  resetWorkflowTurnBreaker();
  seed({ agent: blockedAgent });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('answerBlockedStep', () => {
  it('sends the answer to the blocked step agent as a workflow turn', async () => {
    await useAppStore.getState().answerBlockedStep({
      sessionId: session.id,
      agentId: blockedAgent.id,
      text: '  Push to feat-patient-settings.  ',
    });

    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: session.id,
        agentId: blockedAgent.id,
        origin: 'workflow',
        content: expect.stringContaining('Push to feat-patient-settings.'),
      }),
    );
    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.stringContaining(`<<step-done id="${blockedAgent.id}">>`),
      }),
    );
  });

  it('sends nothing for an empty answer', async () => {
    await useAppStore
      .getState()
      .answerBlockedStep({ sessionId: session.id, agentId: blockedAgent.id, text: '   ' });

    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('refuses when the step is not blocked any more, so the text stays with the caller', async () => {
    seed({ agent: { ...blockedAgent, status: 'running' } });

    await expect(
      useAppStore
        .getState()
        .answerBlockedStep({ sessionId: session.id, agentId: blockedAgent.id, text: 'Go on' }),
    ).rejects.toThrow('no longer waiting for an answer');
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('refuses while a turn of the step is already live', async () => {
    seed({ agent: blockedAgent, turnKind: 'running' });

    await expect(
      useAppStore
        .getState()
        .answerBlockedStep({ sessionId: session.id, agentId: blockedAgent.id, text: 'Go on' }),
    ).rejects.toThrow('no longer waiting for an answer');
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('refuses the answer when every provider is over its limit, so the text stays with the caller', async () => {
    sendTurn.mockResolvedValueOnce({ blockedOverBudget: true });

    await expect(
      useAppStore
        .getState()
        .answerBlockedStep({ sessionId: session.id, agentId: blockedAgent.id, text: 'Go on' }),
    ).rejects.toThrow('Every provider is over its limit');
  });

  it('refuses the answer when another agent holds the folder, so the text stays with the caller', async () => {
    sendTurn.mockResolvedValueOnce({ blockedOverBudget: false, isWriterLeaseDenied: true });

    await expect(
      useAppStore
        .getState()
        .answerBlockedStep({ sessionId: session.id, agentId: blockedAgent.id, text: 'Go on' }),
    ).rejects.toThrow('Another agent is writing');
  });

  it('passes a failed send to the caller to report and retry', async () => {
    sendTurn.mockRejectedValueOnce(new Error('provider unavailable'));

    await expect(
      useAppStore
        .getState()
        .answerBlockedStep({ sessionId: session.id, agentId: blockedAgent.id, text: 'Go on' }),
    ).rejects.toThrow('provider unavailable');
  });

  it('refuses and tells the user when the send starts no turn', async () => {
    sendTurn.mockResolvedValueOnce({ blockedOverBudget: false });

    await expect(
      useAppStore
        .getState()
        .answerBlockedStep({ sessionId: session.id, agentId: blockedAgent.id, text: 'Go on' }),
    ).rejects.toThrow('did not start a turn');
  });

  it('keeps the answer when the lane queued it behind another turn', async () => {
    sendTurn.mockResolvedValueOnce({ blockedOverBudget: false, isLaneQueued: true });

    await expect(
      useAppStore
        .getState()
        .answerBlockedStep({ sessionId: session.id, agentId: blockedAgent.id, text: 'Go on' }),
    ).resolves.toBeUndefined();
  });

  it('treats the answer as attended, so a tripped unattended breaker does not eat it', async () => {
    for (let count = 0; count < 4; count += 1) {
      claimWorkflowTurn({ agentId: blockedAgent.id, nowMs: Date.now() });
    }
    expect(claimWorkflowTurn({ agentId: blockedAgent.id, nowMs: Date.now() })).toBe('tripped');

    await useAppStore
      .getState()
      .answerBlockedStep({ sessionId: session.id, agentId: blockedAgent.id, text: 'Go on' });

    expect(claimWorkflowTurn({ agentId: blockedAgent.id, nowMs: Date.now() })).toBe('granted');
  });

  it('sends the answer on the route the composer picked', async () => {
    const override: TurnProviderOverride = { providerId: 'codex', model: 'gpt-6' };

    await useAppStore.getState().answerBlockedStep({
      sessionId: session.id,
      agentId: blockedAgent.id,
      text: 'Go on',
      override,
    });

    expect(sendTurn).toHaveBeenCalledWith(expect.objectContaining({ override }));
  });

  it.each([
    { kind: 'retired' as const, message: 'Older runs are read only now.' },
    { kind: 'closed' as const, message: 'Closed by you' },
  ])('refuses an answer to a blocked step of a $kind run', async (stop) => {
    const run = aWorkflowRun({ orchestrationStop: stop });
    const stepAgent: Agent = { ...blockedAgent, workflowRunId: run.id };
    useAppStore.setState({
      sessions: [{ ...session, workflowRuns: [run] }],
      sessionPhaseRuns: { [session.id]: [stepAgent] },
    });

    await expect(
      useAppStore
        .getState()
        .answerBlockedStep({ sessionId: session.id, agentId: stepAgent.id, text: 'Go on' }),
    ).rejects.toThrow('This run is read only');
    expect(sendTurn).not.toHaveBeenCalled();
  });
});
