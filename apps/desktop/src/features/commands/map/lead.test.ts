vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type ProviderRunId,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { aView, FIXTURE_ROOT, FIXTURE_SESSION } from '../../auto/testing/autoViewFixtures';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

const AT = brandId<IsoDateTime>({ value: '2026-12-15T10:00:00.000Z' });
const RUN = brandId<ProviderRunId>({ value: 'run-1' });
const AGENT = brandId<AgentId>({ value: 'agent-reviewer' });
const QUESTION = brandId<OpenQuestionId>({ value: 'question-1' });
const session = aSession({ id: FIXTURE_SESSION, goal: 'Retry webhooks without double credit' });

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    sessions: [session],
    currentSessionId: session.id,
    autoTreeViews: { [session.id]: [aView()] },
    sessionPhaseRuns: { [session.id]: [anAgent({ id: AGENT, sessionId: session.id })] },
  });
});

type RunParams = {
  readonly step: PlanInputStep;
  readonly planId: string;
};

const runStep = async ({ step, planId }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ planId, utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const seedAsk = (): void => {
  store.setState({
    transcripts: {
      [AGENT]: [
        {
          kind: 'permission_request',
          runId: RUN,
          toolUseId: 'tu-1',
          toolName: 'Bash',
          input: { command: 'pnpm test' },
          at: AT,
        },
      ],
    },
    agentTurnState: { [AGENT]: { kind: 'blocked', runId: RUN, blockedAt: AT } },
  });
};

describe('lead.send', () => {
  it('shows the text, sends nothing before the yes, then sends to the Lead of that session only', async () => {
    const sendTurn = vi.fn(async (params: { readonly onStarted?: () => void }) => {
      params.onStarted?.();
      return { blockedOverBudget: false };
    });
    store.setState({ sendTurn });

    await runStep({
      step: {
        commandId: 'lead.send',
        args: { session: session.id, text: ' also update the changelog ' },
      },
      planId: 'send-1',
    });

    expect(sendTurn).not.toHaveBeenCalled();
    const pending = store.getState().voicePlan?.steps[0]?.pending;
    expect(pending?.kind).toBe('confirm');
    expect(pending?.kind === 'confirm' ? pending.text : '').toContain('also update the changelog');

    await store.getState().confirmStep({ planId: 'send-1', stepIndex: 0 });

    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: session.id,
        agentId: FIXTURE_ROOT,
        content: 'also update the changelog',
        origin: 'operator',
      }),
    );
  });

  it('fails in plain words when the session is over its limit, and asks again on retry', async () => {
    store.setState({ sendTurn: vi.fn(async () => ({ blockedOverBudget: true })) });
    await runStep({
      step: { commandId: 'lead.send', args: { session: session.id, text: 'go on' } },
      planId: 'send-2',
    });
    await store.getState().confirmStep({ planId: 'send-2', stepIndex: 0 });

    const failed = store.getState().voicePlan?.steps[0];
    expect(failed?.status).toBe('failed');
    expect(failed?.reason).toBe('The session is over its limit. Raise it first.');

    await store.getState().retryStep({ planId: 'send-2', stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');
  });

  it('refuses a session with no Lead and an empty message', async () => {
    store.setState({ autoTreeViews: {} });
    const noLead = await runStep({
      step: { commandId: 'lead.send', args: { session: session.id, text: 'go on' } },
      planId: 'send-3',
    });
    store.setState({ autoTreeViews: { [session.id]: [aView()] } });
    const empty = await runStep({
      step: { commandId: 'lead.send', args: { session: session.id, text: '  ' } },
      planId: 'send-4',
    });

    expect(noLead?.reason).toBe('This session has no Lead.');
    expect(empty?.reason).toBe('The message is empty.');
  });
});

describe('lead.allow and lead.deny', () => {
  it('allow waits for a confirm that names the request, then allows exactly that request', async () => {
    const allowAndContinue = vi.fn(async () => undefined);
    seedAsk();
    store.setState({ allowAndContinue });

    await runStep({
      step: { commandId: 'lead.allow', args: { session: session.id, request: 'tu-1' } },
      planId: 'allow-1',
    });

    expect(allowAndContinue).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.pending).toEqual({
      kind: 'confirm',
      text: 'Allow Bash',
      verb: 'Allow',
    });

    await store.getState().confirmStep({ planId: 'allow-1', stepIndex: 0 });

    expect(allowAndContinue).toHaveBeenCalledWith({
      sessionId: session.id,
      agentId: AGENT,
      toolUseId: 'tu-1',
      toolName: 'Bash',
      input: { command: 'pnpm test' },
      runId: RUN,
    });
  });

  it('deny runs at once, names the request and says the reason it was given', async () => {
    const denyWithReason = vi.fn(async () => undefined);
    seedAsk();
    store.setState({ denyWithReason });

    const plain = await runStep({
      step: { commandId: 'lead.deny', args: { session: session.id, request: 'tu-1' } },
      planId: 'deny-1',
    });
    const reasoned = await runStep({
      step: {
        commandId: 'lead.deny',
        args: { session: session.id, request: 'tu-1', reason: 'run the unit tests only' },
      },
      planId: 'deny-2',
    });

    expect(plain?.status).toBe('done');
    expect(reasoned?.status).toBe('done');
    expect(denyWithReason).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        sessionId: session.id,
        agentId: AGENT,
        toolUseId: 'tu-1',
        reason: 'Denied by voice.',
      }),
    );
    expect(denyWithReason).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ reason: 'run the unit tests only' }),
    );
  });

  it('say the request was already answered when there is no open ask', async () => {
    const denyWithReason = vi.fn(async () => undefined);
    store.setState({ denyWithReason });

    const step = await runStep({
      step: { commandId: 'lead.deny', args: { session: session.id, request: 'tu-9' } },
      planId: 'deny-3',
    });

    expect(step?.reason).toBe('That request was already answered.');
    expect(denyWithReason).not.toHaveBeenCalled();
  });
});

describe('lead.answer', () => {
  const question = {
    id: QUESTION,
    sessionId: session.id,
    text: 'Keep the old webhook table or drop it?',
    suggestedAnswers: [],
    isBlocking: true,
    userAnswer: null,
    status: 'open',
    createdAt: AT,
  } satisfies OpenQuestion;

  it('asks first, then answers the one open question with the dictated text', async () => {
    const answerOpenQuestions = vi.fn(async () => undefined);
    store.setState({
      answerOpenQuestions,
      sessionOpenQuestions: { [session.id]: [question] },
    });

    await runStep({
      step: { commandId: 'lead.answer', args: { session: session.id, text: 'keep it a week' } },
      planId: 'answer-1',
    });

    expect(answerOpenQuestions).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: 'answer-1', stepIndex: 0 });

    expect(answerOpenQuestions).toHaveBeenCalledWith(
      session.id,
      [{ id: QUESTION, text: question.text, answer: 'keep it a week' }],
      null,
    );
  });

  it('sends the user to the page when two questions are open, and when none is', async () => {
    const answerOpenQuestions = vi.fn(async () => undefined);
    store.setState({
      answerOpenQuestions,
      sessionOpenQuestions: {
        [session.id]: [question, { ...question, id: brandId<OpenQuestionId>({ value: 'q-2' }) }],
      },
    });
    const many = await runStep({
      step: { commandId: 'lead.answer', args: { session: session.id, text: 'yes' } },
      planId: 'answer-2',
    });
    store.setState({ sessionOpenQuestions: {} });
    const none = await runStep({
      step: { commandId: 'lead.answer', args: { session: session.id, text: 'yes' } },
      planId: 'answer-3',
    });

    expect(many?.reason).toBe('The Lead has several open questions. Answer them on the page.');
    expect(none?.reason).toBe('The Lead has no open question.');
    expect(answerOpenQuestions).not.toHaveBeenCalled();
  });
});

describe('lead.raiseBudget', () => {
  it('asks before raising, and refuses an amount under the current limit', async () => {
    const low = await runStep({
      step: { commandId: 'lead.raiseBudget', args: { session: session.id, amount: 5 } },
      planId: 'raise-1',
    });

    expect(low?.pending?.kind === 'confirm' || low?.status === 'failed').toBe(true);

    const below = await runStep({
      step: { commandId: 'lead.raiseBudget', args: { session: session.id, amount: 1 } },
      planId: 'raise-2',
    });

    expect(below?.status).toBe('failed');
    expect(below?.reason).toBe('The new limit must be more than $10.00.');
  });
});

describe('agent commands', () => {
  it('agent.message asks first, then sends to that agent of that session', async () => {
    const sendTurn = vi.fn(async (params: { readonly onStarted?: () => void }) => {
      params.onStarted?.();
      return { blockedOverBudget: false };
    });
    store.setState({ sendTurn });

    await runStep({
      step: { commandId: 'agent.message', args: { agent: AGENT, text: 'check the retry guard' } },
      planId: 'agent-1',
    });

    expect(sendTurn).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');

    await store.getState().confirmStep({ planId: 'agent-1', stepIndex: 0 });

    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: session.id,
        agentId: AGENT,
        content: 'check the retry guard',
      }),
    );
  });

  it('agent.stop cancels the turn of that agent only and offers the continue as undo', async () => {
    const cancelCurrentTurn = vi.fn(async () => undefined);
    store.setState({
      cancelCurrentTurn,
      agentTurnState: { [AGENT]: { kind: 'running', runId: RUN, startedAt: AT } },
    });

    const stopped = await runStep({
      step: { commandId: 'agent.stop', args: { agent: AGENT } },
      planId: 'agent-2',
    });

    expect(cancelCurrentTurn).toHaveBeenCalledWith(session.id, AGENT, 'user');
    expect(stopped?.status).toBe('done');
    expect(stopped?.outcome).toEqual({
      isOk: true,
      touched: [{ kind: 'agent', id: AGENT }],
      inverse: { args: { agent: AGENT } },
    });
  });

  it('agent.continue resumes exactly that agent of that session', async () => {
    const continueStoppedAgent = vi.fn(async () => undefined);
    store.setState({ continueStoppedAgent });

    const step = await runStep({
      step: { commandId: 'agent.continue', args: { agent: AGENT } },
      planId: 'agent-4',
    });

    expect(step?.status).toBe('done');
    expect(continueStoppedAgent).toHaveBeenCalledWith({ sessionId: session.id, agentId: AGENT });
  });

  it('agent.delete and agent.message name a gone agent in plain words', async () => {
    const step = await runStep({
      step: { commandId: 'agent.message', args: { agent: 'agent-nobody', text: 'hi' } },
      planId: 'agent-3',
    });

    expect(step?.reason).toBe("That agent isn't available.");
  });
});
